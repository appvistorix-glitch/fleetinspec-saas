import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, NotFoundError } from '../types';

const createDocumentSchema = z.object({
  tipo: z.enum(['CRLV', 'SEGURO', 'CONTRATO', 'TERMO_RESPONSABILIDADE', 'LAUDO', 'NOTA_FISCAL', 'COMPROVANTE', 'CERTIFICADO', 'OUTROS']),
  titulo: z.string().min(1, 'Título é obrigatório'),
  numero: z.string().optional(),
  descricao: z.string().optional(),
  dataEmissao: z.string().datetime().optional(),
  dataValidade: z.string().datetime().optional(),
  observacoes: z.string().optional(),
});

const updateDocumentSchema = createDocumentSchema.partial();

export const listDocuments = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { page = '1', limit = '20', vehicleId, tipo, status } = req.query;

  const pageNum = parseInt(page as string, 10);
  const limitNum = parseInt(limit as string, 10);
  const skip = (pageNum - 1) * limitNum;

  const where: any = { tenantId: authReq.tenantId };

  if (vehicleId) where.vehicleId = vehicleId;
  if (tipo) where.tipo = tipo;
  if (status) where.status = status;

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { dataValidade: 'asc' },
      include: {
        vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
      },
    }),
    prisma.document.count({ where }),
  ]);

  res.json({
    success: true,
    data: documents,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const document = await prisma.document.findFirst({
    where: { id, tenantId: authReq.tenantId },
    include: {
      vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
    },
  });

  if (!document) {
    throw new NotFoundError('Documento não encontrado');
  }

  res.json({ success: true, data: document });
});

export const createDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { vehicleId } = req.params;
  const data = createDocumentSchema.parse(req.body);

  // Verifica se há arquivo
  if (!req.file) {
    throw new NotFoundError('Arquivo do documento é obrigatório');
  }

  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId: authReq.tenantId },
  });

  if (!vehicle) {
    throw new NotFoundError('Veículo não encontrado');
  }

  const document = await prisma.document.create({
    data: {
      ...data,
      tenantId: authReq.tenantId!,
      vehicleId,
      url: req.file.path,
      nomeArquivo: req.file.filename,
      tamanhoBytes: req.file.size,
      mimeType: req.file.mimetype,
    },
    include: {
      vehicle: { select: { placa: true, marca: true, modelo: true } },
    },
  });

  logger.info('Document created', { documentId: document.id, tenantId: authReq.tenantId });

  res.status(201).json({
    success: true,
    data: document,
    message: 'Documento criado com sucesso',
  });
});

export const updateDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;
  const data = updateDocumentSchema.parse(req.body);

  const existing = await prisma.document.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Documento não encontrado');
  }

  const document = await prisma.document.update({
    where: { id },
    data,
  });

  logger.info('Document updated', { documentId: id });

  res.json({
    success: true,
    data: document,
    message: 'Documento atualizado com sucesso',
  });
});

export const deleteDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { id } = req.params;

  const existing = await prisma.document.findFirst({
    where: { id, tenantId: authReq.tenantId },
  });

  if (!existing) {
    throw new NotFoundError('Documento não encontrado');
  }

  await prisma.document.delete({ where: { id } });

  logger.info('Document deleted', { documentId: id });

  res.json({ success: true, message: 'Documento removido com sucesso' });
});

export const getExpiringDocuments = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { days = '30' } = req.query;

  const daysNum = parseInt(days as string, 10);
  const targetDate = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000);

  const documents = await prisma.document.findMany({
    where: {
      tenantId: authReq.tenantId,
      status: 'ATIVO',
      dataValidade: {
        lte: targetDate,
        gte: new Date(),
      },
    },
    orderBy: { dataValidade: 'asc' },
    include: {
      vehicle: { select: { id: true, placa: true, marca: true, modelo: true } },
    },
  });

  res.json({ success: true, data: documents });
});
