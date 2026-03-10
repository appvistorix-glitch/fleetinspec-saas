import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError, ValidationError } from '../types';
import { generateProtocolo } from '../utils/formatters';

const createInspectionSchema = z.object({
  vehicleId: z.string().uuid('Veículo inválido'),
  templateId: z.string().uuid('Checklist inválido'),
  tipo: z.enum([
    'ENTREGA',
    'DEVOLUCAO',
    'ENTRADA',
    'SAIDA',
    'TRANSFERENCIA',
    'PRE_USO_DIARIO',
    'CHECKLIST_ROTINA',
    'POS_SINISTRO',
    'MANUTENCAO',
    'AUDITORIA_INTERNA',
    'EXTRAORDINARIA',
    'ENCERRAMENTO_CONTRATO',
  ]),
  condutorId: z.string().uuid().optional(),
  condutorNomeExterno: z.string().optional(),
  condutorCpfExterno: z.string().optional(),
  kmInicial: z.number().int().min(0).optional(),
  kmFinal: z.number().int().min(0).optional(),
  nivelCombustivel: z.enum(['VAZIO', 'UM_QUARTO', 'METADE', 'TRES_QUARTOS', 'CHEIO']).optional(),
  observacoesGerais: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  vistoriaBaseId: z.string().uuid().optional(),
});

const responseSchema = z.object({
  itemId: z.string().uuid(),
  resposta: z.string(),
  respostaTexto: z.string().optional(),
  observacoes: z.string().optional(),
  fotos: z.array(z.string()).optional(),
});

const completeInspectionSchema = z.object({
  responses: z.array(responseSchema).min(1, 'Pelo menos uma resposta é necessária'),
});

export const listInspections = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', vehicleId, tipo, status, startDate, endDate } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = { tenantId: authReq.tenantId };

  if (vehicleId) where.vehicleId = vehicleId;
  if (tipo) where.tipo = tipo;
  if (status) where.status = status;

  if (startDate || endDate) {
    where.dataInicio = {};
    if (startDate) where.dataInicio.gte = new Date(startDate as string);
    if (endDate) where.dataInicio.lte = new Date(endDate as string);
  }

  const [inspections, total] = await Promise.all([
    prisma.inspection.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataInicio: 'desc' },
      include: {
        vehicle: {
          select: { id: true, placa: true, marca: true, modelo: true },
        },
        vistoriador: {
          select: { id: true, nome: true },
        },
        condutor: {
          select: { id: true, nome: true },
        },
        template: {
          select: { id: true, nome: true },
        },
        _count: {
          select: { damages: true, photos: true },
        },
      },
    }),
    prisma.inspection.count({ where }),
  ]);

  res.json({
    success: true,
    data: inspections,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getInspection = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const inspection = await prisma.inspection.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      vehicle: true,
      vistoriador: { select: { id: true, nome: true, email: true, fotoUrl: true } },
      condutor: { select: { id: true, nome: true, email: true } },
      template: {
        include: {
          sections: {
            include: { items: true },
          },
        },
      },
      responses: {
        include: { item: true },
      },
      photos: true,
      videos: true,
      signatures: true,
      damages: {
        include: { photos: true },
      },
    },
  });

  if (!inspection) {
    throw new NotFoundError('Vistoria não encontrada');
  }

  res.json({ success: true, data: inspection });
});

export const createInspection = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const data = createInspectionSchema.parse(req.body);

  const vehicle = await prisma.vehicle.findFirst({
    where: { id: data.vehicleId, tenantId: authReq.tenantId, deletedAt: null },
  });

  if (!vehicle) {
    throw new NotFoundError('Veículo não encontrado');
  }

  const template = await prisma.checklistTemplate.findFirst({
    where: { id: data.templateId, tenantId: authReq.tenantId, ativo: true },
  });

  if (!template) {
    throw new NotFoundError('Checklist não encontrado ou inativo');
  }

  const protocolo = generateProtocolo();

  const inspection = await prisma.inspection.create({
    data: {
      ...data,
      protocolo,
      tenantId: authReq.tenantId!,
      branchId: authReq.user?.branchId,
      vistoriadorId: authReq.user!.id,
      status: 'EM_ANDAMENTO',
    },
    include: {
      vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
      template: { select: { id: true, nome: true } },
    },
  });

  logger.info('Inspection created', { inspectionId: inspection.id, protocolo });

  res.status(201).json({
    success: true,
    data: inspection,
    message: 'Vistoria iniciada com sucesso',
  });
});

export const saveResponses = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const { responses } = completeInspectionSchema.parse(req.body);

  const inspection = await prisma.inspection.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: { template: { include: { sections: { include: { items: true } } } } },
  });

  if (!inspection) {
    throw new NotFoundError('Vistoria não encontrada');
  }

  if (inspection.status === 'CONCLUIDA') {
    throw new ValidationError('Vistoria já concluída não pode ser alterada');
  }

  const allItems = inspection.template.sections.flatMap((s) => s.items);
  const requiredItems = allItems.filter((i) => i.obrigatorio);
  const respondedItemIds = responses.map((r) => r.itemId);

  const missingItems = requiredItems.filter((i) => !respondedItemIds.includes(i.id));
  if (missingItems.length > 0) {
    throw new ValidationError('Itens obrigatórios não respondidos', {
      items: missingItems.map((i) => i.pergunta),
    });
  }

  for (const response of responses) {
    await prisma.inspectionResponse.upsert({
      where: {
        inspectionId_itemId: {
          inspectionId: id,
          itemId: response.itemId,
        },
      },
      update: {
        resposta: response.resposta,
        respostaTexto: response.respostaTexto,
        observacoes: response.observacoes,
        fotos: response.fotos ?? undefined,
      },
      create: {
        inspectionId: id,
        itemId: response.itemId,
        resposta: response.resposta,
        respostaTexto: response.respostaTexto,
        observacoes: response.observacoes,
        fotos: response.fotos ?? undefined,
      },
    });
  }

  const conformeCount = responses.filter(
    (r) => r.resposta === 'CONFORME' || r.resposta === 'SIM'
  ).length;
  const score = (conformeCount / allItems.length) * 100;

  await prisma.inspection.update({
    where: { id },
    data: { score },
  });

  logger.info('Inspection responses saved', { inspectionId: id, responseCount: responses.length });

  res.json({
    success: true,
    message: 'Respostas salvas com sucesso',
    data: { score },
  });
});

export const completeInspection = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const inspection = await prisma.inspection.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      vehicle: true,
      responses: true,
      template: { include: { sections: { include: { items: true } } } },
    },
  });

  if (!inspection) {
    throw new NotFoundError('Vistoria não encontrada');
  }

  if (inspection.status === 'CONCLUIDA') {
    throw new ValidationError('Vistoria já está concluída');
  }

  const allItems = inspection.template.sections.flatMap((s) => s.items);
  const requiredItems = allItems.filter((i) => i.obrigatorio);
  const respondedItemIds = inspection.responses.map((r) => r.itemId);

  const missingItems = requiredItems.filter((i) => !respondedItemIds.includes(i.id));
  if (missingItems.length > 0) {
    throw new ValidationError('Itens obrigatórios não respondidos', {
      items: missingItems.map((i) => i.pergunta),
    });
  }

  if (inspection.kmFinal && inspection.kmFinal > inspection.vehicle.quilometragemAtual) {
    await prisma.vehicle.update({
      where: { id: inspection.vehicleId },
      data: { quilometragemAtual: inspection.kmFinal },
    });
  }

  const scoreValue = inspection.score ? Number(inspection.score) : 0;

  const updatedInspection = await prisma.inspection.update({
    where: { id },
    data: {
      status: 'CONCLUIDA',
      dataFim: new Date(),
      resultado: scoreValue >= 80 ? 'APROVADO' : 'REPROVADO',
    },
    include: {
      vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
      vistoriador: { select: { id: true, nome: true } },
    },
  });

  logger.info('Inspection completed', { inspectionId: id, protocolo: inspection.protocolo });

  res.json({
    success: true,
    data: updatedInspection,
    message: 'Vistoria concluída com sucesso',
  });
});

export const compareInspections = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const { baseId } = req.query;

  if (!baseId) {
    throw new ValidationError('ID da vistoria base é obrigatório');
  }

  const [currentInspection, baseInspection] = await Promise.all([
    prisma.inspection.findFirst({
      where: { id, tenantId: authReq.tenantId },
      include: {
        responses: { include: { item: true } },
        damages: true,
        vehicle: true,
      },
    }),
    prisma.inspection.findFirst({
      where: { id: baseId as string, tenantId: authReq.tenantId },
      include: {
        responses: { include: { item: true } },
        damages: true,
      },
    }),
  ]);

  if (!currentInspection || !baseInspection) {
    throw new NotFoundError('Vistoria não encontrada');
  }

  const differences: any[] = [];

  for (const currentResp of currentInspection.responses) {
    const baseResp = baseInspection.responses.find((r) => r.itemId === currentResp.itemId);
    if (baseResp && baseResp.resposta !== currentResp.resposta) {
      differences.push({
        item: currentResp.item.pergunta,
        anterior: baseResp.resposta,
        atual: currentResp.resposta,
      });
    }
  }

  const currentDamageIds = currentInspection.damages.map((d) => d.id);
  const baseDamageIds = baseInspection.damages.map((d) => d.id);

  const newDamages = currentInspection.damages.filter((d) => !baseDamageIds.includes(d.id));
  const resolvedDamages = baseInspection.damages.filter((d) => !currentDamageIds.includes(d.id));

  const kmDifference =
    currentInspection.kmFinal && baseInspection.kmFinal
      ? currentInspection.kmFinal - baseInspection.kmFinal
      : null;

  res.json({
    success: true,
    data: {
      currentInspection: {
        id: currentInspection.id,
        protocolo: currentInspection.protocolo,
        data: currentInspection.dataInicio,
      },
      baseInspection: {
        id: baseInspection.id,
        protocolo: baseInspection.protocolo,
        data: baseInspection.dataInicio,
      },
      differences,
      newDamages,
      resolvedDamages,
      kmDifference,
    },
  });
});