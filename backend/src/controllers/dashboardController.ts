import { Request, Response } from 'express';
import prisma from '../config/database';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest } from '../types';

export const getDashboardData = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const tenantId = authReq.tenantId!;

  const today = new Date();
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const [
    // Veículos
    totalVeiculos,
    veiculosDisponiveis,
    veiculosEmUso,
    veiculosManutencao,
    veiculosBloqueados,
    
    // Vistorias
    totalVistorias,
    vistoriasHoje,
    vistoriasMes,
    vistoriasPendentes,
    
    // Avarias
    avariasNovas,
    avariasEmReparo,
    avariasTotal,
    
    // Documentos
    documentosVencidos,
    documentosVencendo,
    
    // Usuários
    totalUsuarios,
    
    // Vistorias recentes
    vistoriasRecentes,
    
    // Avarias recentes
    avariasRecentes,
    
    // Veículos com mais ocorrências
    veiculosTopOcorrencias,
    
    // Vistoriadores mais ativos
    vistoriadoresAtivos,
  ] = await Promise.all([
    // Veículos
    prisma.vehicle.count({ where: { tenantId, deletedAt: null } }),
    prisma.vehicle.count({ where: { tenantId, statusOperacional: 'DISPONIVEL', deletedAt: null } }),
    prisma.vehicle.count({ where: { tenantId, statusOperacional: 'EM_USO', deletedAt: null } }),
    prisma.vehicle.count({ where: { tenantId, statusOperacional: 'EM_MANUTENCAO', deletedAt: null } }),
    prisma.vehicle.count({ where: { tenantId, statusOperacional: 'BLOQUEADO', deletedAt: null } }),
    
    // Vistorias
    prisma.inspection.count({ where: { tenantId } }),
    prisma.inspection.count({ where: { tenantId, dataInicio: { gte: startOfDay } } }),
    prisma.inspection.count({ where: { tenantId, dataInicio: { gte: startOfMonth } } }),
    prisma.inspection.count({ where: { tenantId, status: { in: ['RASCUNHO', 'EM_ANDAMENTO'] } } }),
    
    // Avarias
    prisma.damage.count({ where: { tenantId, status: 'NOVA' } }),
    prisma.damage.count({ where: { tenantId, status: 'EM_REPARO' } }),
    prisma.damage.count({ where: { tenantId } }),
    
    // Documentos
    prisma.document.count({ where: { tenantId, status: 'VENCIDO' } }),
    prisma.document.count({
      where: {
        tenantId,
        status: 'ATIVO',
        dataValidade: {
          lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          gte: new Date(),
        },
      },
    }),
    
    // Usuários
    prisma.user.count({ where: { tenantId, status: 'ATIVO', deletedAt: null } }),
    
    // Vistorias recentes
    prisma.inspection.findMany({
      where: { tenantId },
      orderBy: { dataInicio: 'desc' },
      take: 5,
      include: {
        vehicle: { select: { placa: true, marca: true, modelo: true } },
        vistoriador: { select: { nome: true } },
      },
    }),
    
    // Avarias recentes
    prisma.damage.findMany({
      where: { tenantId },
      orderBy: { dataIdentificacao: 'desc' },
      take: 5,
      include: {
        vehicle: { select: { placa: true, marca: true, modelo: true } },
      },
    }),
    
    // Veículos com mais ocorrências
    prisma.vehicle.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { damages: { _count: 'desc' } },
      take: 5,
      include: {
        _count: { select: { damages: true, inspections: true } },
      },
    }),
    
    // Vistoriadores mais ativos (mês atual)
    prisma.user.findMany({
      where: { tenantId, perfil: { in: ['INSPECTOR', 'ADMIN', 'FLEET_MANAGER'] }, deletedAt: null },
      include: {
        inspectionsAsInspector: {
          where: { dataInicio: { gte: startOfMonth } },
        },
      },
      take: 5,
    }),
  ]);

  // Formata vistoriadores ativos
  const vistoriadoresRanking = vistoriadoresAtivos
    .map(u => ({
      id: u.id,
      nome: u.nome,
      fotoUrl: u.fotoUrl,
      totalVistorias: u.inspectionsAsInspector.length,
    }))
    .sort((a, b) => b.totalVistorias - a.totalVistorias);

  res.json({
    success: true,
    data: {
      kpis: {
        veiculos: {
          total: totalVeiculos,
          disponiveis: veiculosDisponiveis,
          emUso: veiculosEmUso,
          emManutencao: veiculosManutencao,
          bloqueados: veiculosBloqueados,
        },
        vistorias: {
          total: totalVistorias,
          hoje: vistoriasHoje,
          mesAtual: vistoriasMes,
          pendentes: vistoriasPendentes,
        },
        avarias: {
          novas: avariasNovas,
          emReparo: avariasEmReparo,
          total: avariasTotal,
        },
        documentos: {
          vencidos: documentosVencidos,
          vencendo30Dias: documentosVencendo,
        },
        usuarios: {
          total: totalUsuarios,
        },
      },
      vistoriasRecentes,
      avariasRecentes,
      veiculosTopOcorrencias: veiculosTopOcorrencias.map(v => ({
        id: v.id,
        placa: v.placa,
        marca: v.marca,
        modelo: v.modelo,
        totalAvarias: v._count.damages,
        totalVistorias: v._count.inspections,
      })),
      vistoriadoresRanking,
    },
  });
});

export const getInspectionsChart = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const tenantId = authReq.tenantId!;
  const { months = '6' } = req.query;

  const monthsCount = parseInt(months as string, 10);
  const data: { month: string; count: number }[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    
    const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    
    const count = await prisma.inspection.count({
      where: {
        tenantId,
        dataInicio: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
    });

    data.push({
      month: date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
      count,
    });
  }

  res.json({ success: true, data });
});
