import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader } from '../utils/jwt';
import prisma from '../config/database';
import logger from '../config/logger';
import { AuthenticatedRequest, TokenPayload, UnauthorizedError, ForbiddenError } from '../types';
import { UserPerfil } from '@prisma/client';

/**
 * Middleware de autenticação - Verifica se o usuário está autenticado
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      throw new UnauthorizedError('Token de autenticação não fornecido');
    }

    // Verifica e decodifica o token
    const decoded = verifyAccessToken(token) as TokenPayload;

    // Verifica se o usuário ainda existe e está ativo
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { tenant: true },
    });

    if (!user) {
      throw new UnauthorizedError('Usuário não encontrado');
    }

    if (user.status !== 'ATIVO') {
      throw new UnauthorizedError('Usuário inativo ou bloqueado');
    }

    // Verifica se o tenant está ativo (exceto para SUPER_ADMIN)
    if (user.perfil !== 'SUPER_ADMIN' && user.tenant) {
      if (user.tenant.status !== 'ATIVO') {
        throw new UnauthorizedError('Empresa suspensa ou cancelada');
      }
    }

    // Adiciona informações do usuário à requisição
    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email,
      perfil: user.perfil,
      tenantId: user.tenantId,
      branchId: user.branchId,
      nome: user.nome,
    };

    // Define o tenantId da requisição
    (req as AuthenticatedRequest).tenantId = user.tenantId || undefined;

    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: error.message,
        },
      });
      return;
    }

    logger.error('Authentication error', { error });
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Token inválido ou expirado',
      },
    });
  }
};

/**
 * Middleware de autorização por perfil
 */
export const authorize = (...allowedProfiles: UserPerfil[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const user = authReq.user;

    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Usuário não autenticado',
        },
      });
      return;
    }

    // SUPER_ADMIN tem acesso a tudo
    if (user.perfil === 'SUPER_ADMIN') {
      next();
      return;
    }

    // Verifica se o perfil do usuário está na lista de permitidos
    if (!allowedProfiles.includes(user.perfil)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Acesso negado: perfil não autorizado',
        },
      });
      return;
    }

    next();
  };
};

/**
 * Middleware de autorização por permissão específica
 * (Para uso futuro com sistema de permissões granular)
 */
export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const user = authReq.user;

    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Usuário não autenticado',
        },
      });
      return;
    }

    // SUPER_ADMIN tem todas as permissões
    if (user.perfil === 'SUPER_ADMIN') {
      next();
      return;
    }

    // TODO: Implementar verificação de permissões específicas
    // Por enquanto, usa o perfil como base

    next();
  };
};

/**
 * Middleware de multi-tenancy - Garante isolamento de dados
 */
export const tenancyMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const user = authReq.user;

  if (!user) {
    next();
    return;
  }

  // SUPER_ADMIN pode acessar qualquer tenant via header
  if (user.perfil === 'SUPER_ADMIN') {
    const targetTenantId = req.headers['x-tenant-id'] as string;
    if (targetTenantId) {
      // Verifica se o tenant existe
      const tenant = await prisma.tenant.findUnique({
        where: { id: targetTenantId },
      });

      if (!tenant) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Empresa não encontrada',
          },
        });
        return;
      }

      authReq.tenantId = targetTenantId;
    }
  } else {
    // Usuários comuns só podem acessar seu próprio tenant
    if (!user.tenantId) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Usuário não vinculado a uma empresa',
        },
      });
      return;
    }

    authReq.tenantId = user.tenantId;
  }

  next();
};

/**
 * Middleware opcional de autenticação
 * Não bloqueia requisições não autenticadas, apenas adiciona user se existir
 */
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      next();
      return;
    }

    const decoded = verifyAccessToken(token) as TokenPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });

    if (user && user.status === 'ATIVO') {
      (req as AuthenticatedRequest).user = {
        id: user.id,
        email: user.email,
        perfil: user.perfil,
        tenantId: user.tenantId,
        branchId: user.branchId,
        nome: user.nome,
      };
      (req as AuthenticatedRequest).tenantId = user.tenantId || undefined;
    }

    next();
  } catch {
    // Ignora erros de autenticação em rotas opcionais
    next();
  }
};
