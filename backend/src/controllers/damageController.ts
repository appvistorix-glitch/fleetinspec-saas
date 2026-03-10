import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError } from '../types';
import { generateDamageCode } from '../utils/formatters';

const createDamageSchema = z.object({
  tipo: z.enum(['ARRANHAO', 'AMASSADO', 'QUEBRADO', 'FALTANDO', 'RASGADO', 'MANCHA', 'FURO', 'TRINCA', 'CORROSAO', 'DESGASTE', 'OUTROS']),
  localizacao: z.enum(['PARACHOQUE_DIANTEIRO', 'PARACHOQUE_TRASEIRO', 'CAPO', 'PORTA_MALA', 'TETO', 'LATERAL_ESQUERDA', 'LATERAL_DIREITA', 'PARA_LAMA', 'FAROL', 'LANTERNA', 'VIDRO_PARA_BRISA', 'VIDRO_TRASEIRO', 'VIDRO_LATERAL', 'RODA', 'PNEU', 'RETROVISOR', 'INTERIOR', 'PAINEL', 'BANCO', 'OUTROS']),
  lado: z.enum(['ESQUERDO', 'DIREITO', 'CENTRO']).optional(),
  descricao: z.string().min(1, 'Descrição é obrigatória'),
  severidade: z.enum(['LEVE', 'MODERADO', 'GRAVE', 'CRITICO']),
  responsavelTipo: z.enum(['CONDUTOR', 'EMPRESA', 'TERCEIRO', 'SEGURADORA', 'NAO_IDENTIFICADO']).optional(),
  responsavelId: z.string().optional(),
  responsavelNome: z.string().optional(),
  custoEstimado: z.number().positive().optional(),
  observacoes: z.string().optional(),
});

const updateDamageSchema = createDamageSchema.partial().extend({
  status: z.enum(['NOVA', 'EM_ANALISE', 'APROVADA', 'EM_REPARO', 'FINALIZADA', 'RECUSADA']).optional(),
  custoReal: z.number().positive().optional(),
  oficinaNome: z.string().optional(),
  oficinaContato: z.string().optional(),
  dataReparo: z.string().datetime().optional(),
});

export const listDamages = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', vehicleId, status, severidade } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = { tenantId: authReq.tenantId };

  if (vehicleId) where.vehicleId = vehicleId;
  if (status) where.status = status;
  if (severidade) where.severidade = severidade;

  const [damages, total] = await Promise.all([
    prisma.damage.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataIdentificacao: 'desc' },
      include: {
        vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
        inspection: { select: { id: true, protocolo: true } },
        identificadoPor: { select: { id: true, nome: true } },
        _count: { select: { photos: true } },
      },
    }),
    prisma.damage.count({ where }),
  ]);

  res.json({
    success: true,
    data: damages,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getDamage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const damage = await prisma.damage.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      vehicle: true,
      inspection: { select: { id: true, protocolo: true, dataInicio: true } },
      identificadoPor: { select: { id: true, nome: true } },
      photos: true,
    },
  });

  if (!damage) {
    throw new NotFoundError('Avaria não encontrada');
  }

  res.json({ success: true, data: damage });
});

export const createDamage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { inspectionId } = req.params;
  const data = createDamageSchema.parse(req.body);

  const inspection = await prisma.inspection.findFirst({
    where: { id: inspectionId, tenantId: authReq.tenantId },
    include: { vehicle: true },
  });

  if (!inspection) {
    throw new NotFoundError('Vistoria não encontrada');
  }

  const codigo = generateDamageCode();

  const damage = await prisma.damage.create({
    data: {
      ...data,
      codigo,
      tenantId: authReq.tenantId!,
      vehicleId: inspection.vehicleId,
      inspectionId,
      identificadoPorId: authReq.user!.id,
    },
    include: {
      vehicle: { select: { placa: true, marca: true, modelo: true } },
    },
  });

  // Cria notificação
  await prisma.notification.create({
    data: {
      tenantId: authReq.tenantId!,
      tipo: 'NOVA_AVARIA',
      titulo: 'Nova Avaria Identificada',
      mensagem: `Avaria ${codigo} identificada no veículo ${inspection.vehicle.placa}`,
      entidadeTipo: 'DAMAGE',
      entidadeId: damage.id,
    },
  });

  logger.info('Damage created', { damageId: damage.id, codigo });

  res.status(201).json({
    success: true,
    data: damage,
    message: 'Avaria registrada com sucesso',
  });
});

export const updateDamage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateDamageSchema.parse(req.body);

  const existing = await prisma.damage.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Avaria não encontrada');
  }

  const damage = await prisma.damage.update({
    where: { id },
    data,
    include: {
      vehicle: { select: { placa: true, marca: true, modelo: true } },
    },
  });

  logger.info('Damage updated', { damageId: id });

  res.json({
    success: true,
    data: damage,
    message: 'Avaria atualizada com sucesso',
  });
});

export const deleteDamage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.damage.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Avaria não encontrada');
  }

  await prisma.damage.delete({ where: { id } });

  logger.info('Damage deleted', { damageId: id });

  res.json({ success: true, message: 'Avaria removida com sucesso' });
});
