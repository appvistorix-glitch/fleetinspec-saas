import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError } from '../types';

const checklistItemSchema = z.object({
  pergunta: z.string().min(1, 'Pergunta é obrigatória'),
  descricao: z.string().optional(),
  ordem: z.number().int().min(0),
  tipoResposta: z.enum([
    'SIM_NAO',
    'CONFORME_NAO_CONFORME',
    'TEXTO_CURTO',
    'TEXTO_LONGO',
    'NUMERO',
    'DATA',
    'HORA',
    'FOTO',
    'MULTIPLAS_FOTOS',
    'VIDEO',
    'SELECAO_UNICA',
    'MULTIPLA_ESCOLHA',
    'ASSINATURA',
    'GEOLOCALIZACAO',
    'HODOMETRO',
    'UPLOAD_DOCUMENTO',
  ]),
  obrigatorio: z.boolean().default(true),
  peso: z.number().int().min(0).default(1),
  opcoes: z.array(z.object({ valor: z.string(), label: z.string() })).optional(),
  fotoObrigatoria: z.boolean().default(false),
  maxFotos: z.number().int().min(1).max(10).default(3),
  observacaoObrigatoria: z.boolean().default(false),
  observacaoCondicional: z.boolean().default(false),
});

const checklistSectionSchema = z.object({
  nome: z.string().min(1, 'Nome da seção é obrigatório'),
  descricao: z.string().optional(),
  ordem: z.number().int().min(0),
  obrigatoria: z.boolean().default(true),
  items: z.array(checklistItemSchema).min(1, 'Seção deve ter pelo menos um item'),
});

const createChecklistSchema = z.object({
  nome: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  descricao: z.string().optional(),
  tipoVistoria: z.enum([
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
  tipoVeiculo: z.array(z.enum(['LEVE', 'MEDIO', 'PESADO', 'MOTO'])),
  ativo: z.boolean().default(true),
  sections: z.array(checklistSectionSchema).min(1, 'Checklist deve ter pelo menos uma seção'),
});

const updateChecklistSchema = createChecklistSchema.partial();

export const listChecklists = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', tipoVistoria, ativo = 'true' } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = {
    tenantId: authReq.tenantId,
    ativo: ativo === 'true',
  };

  if (tipoVistoria) where.tipoVistoria = tipoVistoria;

  const [checklists, total] = await Promise.all([
    prisma.checklistTemplate.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataCriacao: 'desc' },
      include: {
        _count: { select: { sections: true, inspections: true } },
        sections: {
          include: {
            _count: { select: { items: true } },
          },
        },
      },
    }),
    prisma.checklistTemplate.count({ where }),
  ]);

  res.json({
    success: true,
    data: checklists,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getChecklist = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const checklist = await prisma.checklistTemplate.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      sections: {
        orderBy: { ordem: 'asc' },
        include: {
          items: {
            orderBy: { ordem: 'asc' },
          },
        },
      },
      _count: { select: { inspections: true } },
    },
  });

  if (!checklist) {
    throw new NotFoundError('Checklist não encontrado');
  }

  res.json({ success: true, data: checklist });
});

export const createChecklist = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const data = createChecklistSchema.parse(req.body);

  const checklist = await prisma.checklistTemplate.create({
    data: {
      nome: data.nome,
      descricao: data.descricao,
      tipoVistoria: data.tipoVistoria,
      tipoVeiculo: data.tipoVeiculo,
      ativo: data.ativo,
      tenantId: authReq.tenantId!,
      sections: {
        create: data.sections.map((section) => ({
          nome: section.nome,
          descricao: section.descricao,
          ordem: section.ordem,
          obrigatoria: section.obrigatoria,
          items: {
            create: section.items.map((item) => ({
              pergunta: item.pergunta,
              descricao: item.descricao,
              ordem: item.ordem,
              tipoResposta: item.tipoResposta,
              obrigatorio: item.obrigatorio,
              peso: item.peso,
              opcoes: item.opcoes ?? undefined,
              fotoObrigatoria: item.fotoObrigatoria,
              maxFotos: item.maxFotos,
              observacaoObrigatoria: item.observacaoObrigatoria,
              observacaoCondicional: item.observacaoCondicional,
            })),
          },
        })),
      },
    },
    include: {
      sections: {
        include: { items: true },
      },
    },
  });

  logger.info('Checklist created', { checklistId: checklist.id, tenantId: authReq.tenantId });

  res.status(201).json({
    success: true,
    data: checklist,
    message: 'Checklist criado com sucesso',
  });
});

export const updateChecklist = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateChecklistSchema.parse(req.body);

  const existing = await prisma.checklistTemplate.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Checklist não encontrado');
  }

  if (data.sections) {
    await prisma.checklistSection.deleteMany({
      where: { templateId: id },
    });

    for (const section of data.sections) {
      await prisma.checklistSection.create({
        data: {
          templateId: id,
          nome: section.nome,
          descricao: section.descricao,
          ordem: section.ordem,
          obrigatoria: section.obrigatoria,
          items: {
            create: section.items.map((item) => ({
              pergunta: item.pergunta,
              descricao: item.descricao,
              ordem: item.ordem,
              tipoResposta: item.tipoResposta,
              obrigatorio: item.obrigatorio,
              peso: item.peso,
              opcoes: item.opcoes ?? undefined,
              fotoObrigatoria: item.fotoObrigatoria,
              maxFotos: item.maxFotos,
              observacaoObrigatoria: item.observacaoObrigatoria,
              observacaoCondicional: item.observacaoCondicional,
            })),
          },
        },
      });
    }
  }

  const checklist = await prisma.checklistTemplate.update({
    where: { id },
    data: {
      nome: data.nome,
      descricao: data.descricao,
      tipoVistoria: data.tipoVistoria,
      tipoVeiculo: data.tipoVeiculo,
      ativo: data.ativo,
      versao: { increment: 1 },
    },
    include: {
      sections: {
        include: { items: true },
      },
    },
  });

  logger.info('Checklist updated', { checklistId: checklist.id });

  res.json({
    success: true,
    data: checklist,
    message: 'Checklist atualizado com sucesso',
  });
});

export const deleteChecklist = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.checklistTemplate.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: { _count: { select: { inspections: true } } },
  });

  if (!existing) {
    throw new NotFoundError('Checklist não encontrado');
  }

  if (existing._count.inspections > 0) {
    await prisma.checklistTemplate.update({
      where: { id },
      data: { ativo: false },
    });

    res.json({
      success: true,
      message: 'Checklist desativado (possui vistorias vinculadas)',
    });
    return;
  }

  await prisma.checklistTemplate.delete({ where: { id } });

  logger.info('Checklist deleted', { checklistId: id });

  res.json({
    success: true,
    message: 'Checklist removido com sucesso',
  });
});