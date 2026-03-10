import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError, ConflictError } from '../types';

const createBranchSchema = z.object({
  nome: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  codigo: z.string().optional(),
  cep: z.string().optional(),
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().length(2).optional(),
  telefone: z.string().optional(),
  email: z.string().email().optional(),
  gestorId: z.string().uuid().optional(),
  observacoes: z.string().optional(),
});

const updateBranchSchema = createBranchSchema.partial();

export const listBranches = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', search } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = { tenantId: authReq.tenantId };

  if (search) {
    where.OR = [
      { nome: { contains: search as string, mode: 'insensitive' } },
      { codigo: { contains: search as string, mode: 'insensitive' } },
      { cidade: { contains: search as string, mode: 'insensitive' } },
    ];
  }

  const [branches, total] = await Promise.all([
    prisma.branch.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { nome: 'asc' },
      include: {
        gestor: { select: { id: true, nome: true, email: true } },
        _count: { select: { users: true, vehicles: true } },
      },
    }),
    prisma.branch.count({ where }),
  ]);

  res.json({
    success: true,
    data: branches,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getBranch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const branch = await prisma.branch.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      gestor: { select: { id: true, nome: true, email: true } },
      _count: { select: { users: true, vehicles: true } },
    },
  });

  if (!branch) {
    throw new NotFoundError('Filial não encontrada');
  }

  res.json({ success: true, data: branch });
});

export const createBranch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const data = createBranchSchema.parse(req.body);

  if (data.codigo) {
    const existing = await prisma.branch.findFirst({
      where: { codigo: data.codigo, tenantId: authReq.tenantId },
    });
    if (existing) {
      throw new ConflictError('Código já cadastrado em outra filial');
    }
  }

  const branch = await prisma.branch.create({
    data: {
      ...data,
      tenantId: authReq.tenantId!,
    },
    include: {
      gestor: { select: { id: true, nome: true } },
    },
  });

  logger.info('Branch created', { branchId: branch.id, tenantId: authReq.tenantId });

  res.status(201).json({
    success: true,
    data: branch,
    message: 'Filial criada com sucesso',
  });
});

export const updateBranch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateBranchSchema.parse(req.body);

  const existing = await prisma.branch.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Filial não encontrada');
  }

  if (data.codigo && data.codigo !== existing.codigo) {
    const codeExists = await prisma.branch.findFirst({
      where: { codigo: data.codigo, tenantId: authReq.tenantId, id: { not: id } },
    });
    if (codeExists) {
      throw new ConflictError('Código já cadastrado em outra filial');
    }
  }

  const branch = await prisma.branch.update({
    where: { id },
    data,
    include: {
      gestor: { select: { id: true, nome: true } },
    },
  });

  logger.info('Branch updated', { branchId: branch.id });

  res.json({
    success: true,
    data: branch,
    message: 'Filial atualizada com sucesso',
  });
});

export const deleteBranch = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.branch.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: { _count: { select: { users: true, vehicles: true } } },
  });

  if (!existing) {
    throw new NotFoundError('Filial não encontrada');
  }

  if (existing._count.users > 0 || existing._count.vehicles > 0) {
    throw new ConflictError('Não é possível remover filial com usuários ou veículos vinculados');
  }

  await prisma.branch.delete({ where: { id } });

  logger.info('Branch deleted', { branchId: id });

  res.json({ success: true, message: 'Filial removida com sucesso' });
});
