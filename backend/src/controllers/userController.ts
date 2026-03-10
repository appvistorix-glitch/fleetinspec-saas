import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError, ConflictError, ValidationError } from '../types';
import { hashPassword } from '../utils/crypto';
import { isValidEmail, isStrongPassword, getPasswordRequirements } from '../utils/validators';

const createUserSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  senha: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
  telefone: z.string().optional(),
  cpf: z.string().optional(),
  perfil: z.enum(['ADMIN', 'FLEET_MANAGER', 'INSPECTOR', 'DRIVER', 'AUDITOR']),
  branchId: z.string().uuid().optional(),
});

const updateUserSchema = createUserSchema.partial().omit({ senha: true });

const changeUserPasswordSchema = z.object({
  novaSenha: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
});

export const listUsers = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', search, perfil, status = 'ATIVO' } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = {
    tenantId: authReq.tenantId,
    deletedAt: null,
  };

  if (perfil) where.perfil = perfil;
  if (status) where.status = status;

  if (search) {
    where.OR = [
      { nome: { contains: search as string, mode: 'insensitive' } },
      { email: { contains: search as string, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { nome: 'asc' },
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        cpf: true,
        fotoUrl: true,
        perfil: true,
        status: true,
        ultimoAcesso: true,
        dataCriacao: true,
        branch: { select: { id: true, nome: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    success: true,
    data: users,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const user = await prisma.user.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      cpf: true,
      fotoUrl: true,
      perfil: true,
      status: true,
      ultimoAcesso: true,
      dataCriacao: true,
      branch: { select: { id: true, nome: true } },
    },
  });

  if (!user) {
    throw new NotFoundError('Usuário não encontrado');
  }

  res.json({ success: true, data: user });
});

export const createUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const data = createUserSchema.parse(req.body);

  if (!isValidEmail(data.email)) {
    throw new ValidationError('Email inválido', { email: ['Email inválido'] });
  }

  if (!isStrongPassword(data.senha)) {
    const requirements = getPasswordRequirements(data.senha);
    throw new ValidationError('Senha não atende aos requisitos', { senha: requirements });
  }

  const existing = await prisma.user.findFirst({
    where: { email: data.email, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (existing) {
    throw new ConflictError('Email já cadastrado nesta empresa');
  }

  const senhaHash = await hashPassword(data.senha);

  const user = await prisma.user.create({
    data: {
      ...data,
      senhaHash,
      tenantId: authReq.tenantId!,
      status: 'ATIVO',
    },
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      perfil: true,
      status: true,
      dataCriacao: true,
    },
  });

  logger.info('User created', { userId: user.id, tenantId: authReq.tenantId });

  res.status(201).json({
    success: true,
    data: user,
    message: 'Usuário criado com sucesso',
  });
});

export const updateUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateUserSchema.parse(req.body);

  const existing = await prisma.user.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError('Usuário não encontrado');
  }

  if (data.email && data.email !== existing.email) {
    const emailExists = await prisma.user.findFirst({
      where: { email: data.email, tenantId: authReq.tenantId, id: { not: id }, deletedAt: null },
    });
    if (emailExists) {
      throw new ConflictError('Email já cadastrado em outro usuário');
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data,
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      perfil: true,
      status: true,
      dataAtualizacao: true,
    },
  });

  logger.info('User updated', { userId: user.id });

  res.json({
    success: true,
    data: user,
    message: 'Usuário atualizado com sucesso',
  });
});

export const deleteUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.user.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError('Usuário não encontrado');
  }

  await prisma.user.update({
    where: { id },
    data: { deletedAt: new Date(), status: 'INATIVO' },
  });

  logger.info('User soft deleted', { userId: id });

  res.json({ success: true, message: 'Usuário removido com sucesso' });
});

export const resetUserPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const { novaSenha } = changeUserPasswordSchema.parse(req.body);

  if (!isStrongPassword(novaSenha)) {
    const requirements = getPasswordRequirements(novaSenha);
    throw new ValidationError('Senha não atende aos requisitos', { novaSenha: requirements });
  }

  const existing = await prisma.user.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError('Usuário não encontrado');
  }

  const senhaHash = await hashPassword(novaSenha);

  await prisma.user.update({
    where: { id },
    data: { senhaHash },
  });

  // Revoga tokens
  await prisma.refreshToken.updateMany({
    where: { userId: id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  logger.info('User password reset', { userId: id });

  res.json({ success: true, message: 'Senha redefinida com sucesso' });
});
