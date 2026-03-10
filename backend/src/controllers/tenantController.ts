import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError, ConflictError, ValidationError } from '../types';
import { isValidCNPJ, isValidEmail } from '../utils/validators';
import { formatCNPJ } from '../utils/formatters';

// Schemas de validação
const createTenantSchema = z.object({
  razaoSocial: z.string().min(3, 'Razão social é obrigatória'),
  nomeFantasia: z.string().min(2, 'Nome fantasia é obrigatório'),
  cnpj: z.string().min(14, 'CNPJ inválido'),
  email: z.string().email('Email inválido'),
  telefone: z.string().optional(),
  cep: z.string().optional(),
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().length(2, 'Estado deve ter 2 caracteres').optional(),
  responsavelNome: z.string().optional(),
  responsavelEmail: z.string().email().optional(),
  responsavelTelefone: z.string().optional(),
  plano: z.enum(['TRIAL', 'BASICO', 'PROFISSIONAL', 'EMPRESARIAL']).default('TRIAL'),
  limiteUsuarios: z.number().int().positive().default(5),
  limiteVeiculos: z.number().int().positive().default(10),
  limiteArmazenamentoGb: z.number().int().positive().default(5),
});

const updateTenantSchema = createTenantSchema.partial();

const tenantQuerySchema = z.object({
  page: z.string().default('1'),
  limit: z.string().default('20'),
  search: z.string().optional(),
  status: z.enum(['ATIVO', 'SUSPENSO', 'CANCELADO', 'PENDENTE']).optional(),
  plano: z.enum(['TRIAL', 'BASICO', 'PROFISSIONAL', 'EMPRESARIAL']).optional(),
});

/**
 * Lista todas as empresas (apenas SUPER_ADMIN)
 * GET /api/tenants
 */
export const listTenants = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { page, limit, search, status, plano } = tenantQuerySchema.parse(req.query);

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  // Constrói filtros
  const where: any = {};

  if (status) {
    where.status = status;
  }

  if (plano) {
    where.plano = plano;
  }

  if (search) {
    where.OR = [
      { razaoSocial: { contains: search, mode: 'insensitive' } },
      { nomeFantasia: { contains: search, mode: 'insensitive' } },
      { cnpj: { contains: search.replace(/\D/g, '') } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Busca empresas com paginação
  const [tenants, total] = await Promise.all([
    prisma.tenant.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataCriacao: 'desc' },
      select: {
        id: true,
        razaoSocial: true,
        nomeFantasia: true,
        cnpj: true,
        email: true,
        telefone: true,
        logoUrl: true,
        plano: true,
        status: true,
        limiteUsuarios: true,
        limiteVeiculos: true,
        armazenamentoUsadoMb: true,
        dataCriacao: true,
        dataExpiracao: true,
        _count: {
          select: {
            users: true,
            vehicles: true,
            inspections: true,
          },
        },
      },
    }),
    prisma.tenant.count({ where }),
  ]);

  res.json({
    success: true,
    data: tenants.map(tenant => ({
      ...tenant,
      cnpj: formatCNPJ(tenant.cnpj),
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

/**
 * Obtém detalhes de uma empresa
 * GET /api/tenants/:id
 */
export const getTenant = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  // Verifica permissão
  if (authReq.user?.perfil !== 'SUPER_ADMIN' && authReq.tenantId !== id) {
    throw new NotFoundError('Empresa não encontrada');
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          users: true,
          vehicles: true,
          branches: true,
          inspections: true,
          damages: true,
        },
      },
      settings: true,
    },
  });

  if (!tenant) {
    throw new NotFoundError('Empresa não encontrada');
  }

  res.json({
    success: true,
    data: {
      ...tenant,
      cnpj: formatCNPJ(tenant.cnpj),
    },
  });
});

/**
 * Cria uma nova empresa (apenas SUPER_ADMIN)
 * POST /api/tenants
 */
export const createTenant = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const data = createTenantSchema.parse(req.body);

  // Valida CNPJ
  if (!isValidCNPJ(data.cnpj)) {
    throw new ValidationError('CNPJ inválido', { cnpj: ['CNPJ inválido'] });
  }

  // Remove formatação do CNPJ
  const cnpjClean = data.cnpj.replace(/\D/g, '');

  // Verifica se CNPJ já existe
  const existingTenant = await prisma.tenant.findUnique({
    where: { cnpj: cnpjClean },
  });

  if (existingTenant) {
    throw new ConflictError('CNPJ já cadastrado');
  }

  // Cria empresa
  const tenant = await prisma.tenant.create({
    data: {
      ...data,
      cnpj: cnpjClean,
      dataExpiracao: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 dias de trial
    },
  });

  // Cria configurações padrão
  await prisma.tenantSettings.create({
    data: {
      tenantId: tenant.id,
    },
  });

  logger.info('Tenant created', { tenantId: tenant.id, cnpj: cnpjClean });

  res.status(201).json({
    success: true,
    data: {
      ...tenant,
      cnpj: formatCNPJ(tenant.cnpj),
    },
    message: 'Empresa criada com sucesso',
  });
});

/**
 * Atualiza uma empresa
 * PUT /api/tenants/:id
 */
export const updateTenant = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;
  const data = updateTenantSchema.parse(req.body);

  // Verifica permissão
  if (authReq.user?.perfil !== 'SUPER_ADMIN' && authReq.tenantId !== id) {
    throw new NotFoundError('Empresa não encontrada');
  }

  // Verifica se empresa existe
  const existingTenant = await prisma.tenant.findUnique({
    where: { id },
  });

  if (!existingTenant) {
    throw new NotFoundError('Empresa não encontrada');
  }

  // Valida CNPJ se fornecido
  if (data.cnpj) {
    if (!isValidCNPJ(data.cnpj)) {
      throw new ValidationError('CNPJ inválido', { cnpj: ['CNPJ inválido'] });
    }

    const cnpjClean = data.cnpj.replace(/\D/g, '');

    // Verifica se CNPJ já existe em outra empresa
    const cnpjExists = await prisma.tenant.findFirst({
      where: {
        cnpj: cnpjClean,
        id: { not: id },
      },
    });

    if (cnpjExists) {
      throw new ConflictError('CNPJ já cadastrado em outra empresa');
    }

    data.cnpj = cnpjClean;
  }

  // Atualiza empresa
  const tenant = await prisma.tenant.update({
    where: { id },
    data,
  });

  logger.info('Tenant updated', { tenantId: tenant.id });

  res.json({
    success: true,
    data: {
      ...tenant,
      cnpj: formatCNPJ(tenant.cnpj),
    },
    message: 'Empresa atualizada com sucesso',
  });
});

/**
 * Remove uma empresa (soft delete - apenas SUPER_ADMIN)
 * DELETE /api/tenants/:id
 */
export const deleteTenant = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  // Apenas SUPER_ADMIN pode remover empresas
  if (authReq.user?.perfil !== 'SUPER_ADMIN') {
    throw new NotFoundError('Empresa não encontrada');
  }

  // Verifica se empresa existe
  const existingTenant = await prisma.tenant.findUnique({
    where: { id },
  });

  if (!existingTenant) {
    throw new NotFoundError('Empresa não encontrada');
  }

  // Atualiza status para CANCELADO (soft delete)
  await prisma.tenant.update({
    where: { id },
    data: { status: 'CANCELADO' },
  });

  logger.info('Tenant cancelled', { tenantId: id });

  res.json({
    success: true,
    message: 'Empresa cancelada com sucesso',
  });
});

/**
 * Obtém estatísticas da empresa
 * GET /api/tenants/:id/stats
 */
export const getTenantStats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const authReq = req as AuthenticatedRequest;

  // Verifica permissão
  if (authReq.user?.perfil !== 'SUPER_ADMIN' && authReq.tenantId !== id) {
    throw new NotFoundError('Empresa não encontrada');
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id },
  });

  if (!tenant) {
    throw new NotFoundError('Empresa não encontrada');
  }

  // Busca estatísticas
  const [
    totalVeiculos,
    veiculosDisponiveis,
    veiculosEmUso,
    veiculosManutencao,
    totalUsuarios,
    totalVistorias,
    vistoriasMes,
    avariasPendentes,
    documentosVencendo,
  ] = await Promise.all([
    prisma.vehicle.count({ where: { tenantId: id } }),
    prisma.vehicle.count({ where: { tenantId: id, statusOperacional: 'DISPONIVEL' } }),
    prisma.vehicle.count({ where: { tenantId: id, statusOperacional: 'EM_USO' } }),
    prisma.vehicle.count({ where: { tenantId: id, statusOperacional: 'EM_MANUTENCAO' } }),
    prisma.user.count({ where: { tenantId: id, status: 'ATIVO' } }),
    prisma.inspection.count({ where: { tenantId: id } }),
    prisma.inspection.count({
      where: {
        tenantId: id,
        dataCriacao: {
          gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        },
      },
    }),
    prisma.damage.count({
      where: {
        tenantId: id,
        status: { in: ['NOVA', 'EM_ANALISE', 'APROVADA', 'EM_REPARO'] },
      },
    }),
    prisma.document.count({
      where: {
        tenantId: id,
        dataValidade: {
          lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          gte: new Date(),
        },
        status: 'ATIVO',
      },
    }),
  ]);

  res.json({
    success: true,
    data: {
      veiculos: {
        total: totalVeiculos,
        disponiveis: veiculosDisponiveis,
        emUso: veiculosEmUso,
        emManutencao: veiculosManutencao,
      },
      usuarios: {
        total: totalUsuarios,
      },
      vistorias: {
        total: totalVistorias,
        mesAtual: vistoriasMes,
      },
      avarias: {
        pendentes: avariasPendentes,
      },
      documentos: {
        vencendo30Dias: documentosVencendo,
      },
      limites: {
        usuarios: tenant.limiteUsuarios,
        veiculos: tenant.limiteVeiculos,
        armazenamentoGb: tenant.limiteArmazenamentoGb,
        armazenamentoUsadoMb: tenant.armazenamentoUsadoMb,
      },
    },
  });
});
