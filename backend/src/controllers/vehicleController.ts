import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError, ConflictError, ValidationError } from '../types';
import { isValidPlaca } from '../utils/validators';
import { formatPlaca } from '../utils/formatters';

// Schemas
const createVehicleSchema = z.object({
  placa: z.string().min(7, 'Placa inválida'),
  renavam: z.string().optional(),
  chassi: z.string().optional(),
  marca: z.string().min(1, 'Marca é obrigatória'),
  modelo: z.string().min(1, 'Modelo é obrigatório'),
  versao: z.string().optional(),
  anoFabricacao: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  anoModelo: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  cor: z.string().min(1, 'Cor é obrigatória'),
  combustivel: z.enum(['GASOLINA', 'ETANOL', 'FLEX', 'DIESEL', 'GNV', 'ELETRICO', 'HIBRIDO']),
  categoria: z.enum(['PASSEIO', 'SUV', 'CAMINHONETE', 'CAMINHAO', 'MOTO', 'VAN', 'ONIBUS', 'TRATOR', 'IMPLEMENTO', 'OUTROS']),
  tipo: z.enum(['LEVE', 'MEDIO', 'PESADO', 'MOTO']),
  quilometragemAtual: z.number().int().min(0).default(0),
  hodometro: z.number().int().min(0).optional(),
  numeroPatrimonio: z.string().optional(),
  statusOperacional: z.enum(['DISPONIVEL', 'EM_USO', 'EM_MANUTENCAO', 'BLOQUEADO', 'SINISTRADO', 'RESERVADO', 'INATIVO']).default('DISPONIVEL'),
  branchId: z.string().uuid().optional(),
  dataAquisicao: z.string().datetime().optional(),
  valorAquisicao: z.number().positive().optional(),
  vencimentoLicenciamento: z.string().datetime().optional(),
  vencimentoSeguro: z.string().datetime().optional(),
  vencimentoVistoriaObrigatoria: z.string().datetime().optional(),
  observacoes: z.string().optional(),
});

const updateVehicleSchema = createVehicleSchema.partial();

const vehicleQuerySchema = z.object({
  page: z.string().default('1'),
  limit: z.string().default('20'),
  search: z.string().optional(),
  status: z.string().optional(),
  categoria: z.string().optional(),
  branchId: z.string().optional(),
});

export const listVehicles = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page, limit, search, status, categoria, branchId } = vehicleQuerySchema.parse(req.query);

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = {
    tenantId: authReq.tenantId,
    deletedAt: null,
  };

  if (status) where.statusOperacional = status;
  if (categoria) where.categoria = categoria;
  if (branchId) where.branchId = branchId;

  if (search) {
    where.OR = [
      { placa: { contains: search.toUpperCase().replace(/[^A-Z0-9]/g, ''), mode: 'insensitive' } },
      { modelo: { contains: search, mode: 'insensitive' } },
      { marca: { contains: search, mode: 'insensitive' } },
      { numeroPatrimonio: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [vehicles, total] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataCriacao: 'desc' },
      include: {
        branch: { select: { id: true, nome: true } },
        _count: {
          select: { inspections: true, damages: true },
        },
      },
    }),
    prisma.vehicle.count({ where }),
  ]);

  res.json({
    success: true,
    data: vehicles.map(v => ({
      ...v,
      placa: formatPlaca(v.placa),
    })),
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
      hasNext: pageNum * limitNum < total,
      hasPrev: pageNum > 1,
    },
  });
});

export const getVehicle = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const vehicle = await prisma.vehicle.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
    include: {
      branch: { select: { id: true, nome: true } },
      _count: {
        select: { inspections: true, damages: true, documents: true },
      },
    },
  });

  if (!vehicle) {
    throw new NotFoundError('Veículo não encontrado');
  }

  res.json({
    success: true,
    data: {
      ...vehicle,
      placa: formatPlaca(vehicle.placa),
    },
  });
});

export const createVehicle = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const data = createVehicleSchema.parse(req.body);

  // Valida placa
  if (!isValidPlaca(data.placa)) {
    throw new ValidationError('Placa inválida', { placa: ['Placa inválida'] });
  }

  const placaClean = data.placa.toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Verifica se placa já existe no tenant
  const existing = await prisma.vehicle.findFirst({
    where: { placa: placaClean, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (existing) {
    throw new ConflictError('Placa já cadastrada nesta empresa');
  }

  const vehicle = await prisma.vehicle.create({
    data: {
      ...data,
      placa: placaClean,
      tenantId: authReq.tenantId!,
    },
  });

  logger.info('Vehicle created', { vehicleId: vehicle.id, tenantId: authReq.tenantId });

  res.status(201).json({
    success: true,
    data: {
      ...vehicle,
      placa: formatPlaca(vehicle.placa),
    },
    message: 'Veículo criado com sucesso',
  });
});

export const updateVehicle = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateVehicleSchema.parse(req.body);

  const existing = await prisma.vehicle.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError('Veículo não encontrado');
  }

  if (data.placa) {
    if (!isValidPlaca(data.placa)) {
      throw new ValidationError('Placa inválida', { placa: ['Placa inválida'] });
    }

    const placaClean = data.placa.toUpperCase().replace(/[^A-Z0-9]/g, '');
    
    const placaExists = await prisma.vehicle.findFirst({
      where: { placa: placaClean, tenantId: authReq.tenantId, id: { not: id }, deletedAt: null },
    });

    if (placaExists) {
      throw new ConflictError('Placa já cadastrada em outro veículo');
    }

    data.placa = placaClean;
  }

  const vehicle = await prisma.vehicle.update({
    where: { id },
    data,
  });

  logger.info('Vehicle updated', { vehicleId: vehicle.id });

  res.json({
    success: true,
    data: {
      ...vehicle,
      placa: formatPlaca(vehicle.placa),
    },
    message: 'Veículo atualizado com sucesso',
  });
});

export const deleteVehicle = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.vehicle.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError('Veículo não encontrado');
  }

  await prisma.vehicle.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  logger.info('Vehicle soft deleted', { vehicleId: id });

  res.json({
    success: true,
    message: 'Veículo removido com sucesso',
  });
});

export const getVehicleHistory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const vehicle = await prisma.vehicle.findFirst({
    where: { id, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!vehicle) {
    throw new NotFoundError('Veículo não encontrado');
  }

  const [inspections, damages, documents, statusHistory] = await Promise.all([
    prisma.inspection.findMany({
      where: { vehicleId: id, tenantId: authReq.tenantId },
      orderBy: { dataInicio: 'desc' },
      take: 20,
      include: {
        vistoriador: { select: { id: true, nome: true } },
        condutor: { select: { id: true, nome: true } },
        _count: { select: { damages: true } },
      },
    }),
    prisma.damage.findMany({
      where: { vehicleId: id, tenantId: authReq.tenantId },
      orderBy: { dataIdentificacao: 'desc' },
      take: 20,
    }),
    prisma.document.findMany({
      where: { vehicleId: id, tenantId: authReq.tenantId },
      orderBy: { dataValidade: 'asc' },
    }),
    prisma.vehicleStatusHistory.findMany({
      where: { vehicleId: id },
      orderBy: { dataMudanca: 'desc' },
      take: 20,
    }),
  ]);

  res.json({
    success: true,
    data: {
      vehicle: {
        ...vehicle,
        placa: formatPlaca(vehicle.placa),
      },
      inspections,
      damages,
      documents,
      statusHistory,
    },
  });
});
