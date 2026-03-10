import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import logger from '../config/logger';
import { hashPassword, comparePassword, generateRandomToken } from '../utils/crypto';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { asyncHandler } from '../middlewares/errorHandler';
import { AuthenticatedRequest, UnauthorizedError, ValidationError, ConflictError } from '../types';
import { isStrongPassword, getPasswordRequirements } from '../utils/validators';

// Schemas de validação
const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  senha: z.string().min(1, 'Senha é obrigatória'),
});

const registerSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  senha: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
  telefone: z.string().optional(),
  tenantId: z.string().uuid().optional(),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token é obrigatório'),
});

const changePasswordSchema = z.object({
  senhaAtual: z.string().min(1, 'Senha atual é obrigatória'),
  novaSenha: z.string().min(8, 'Nova senha deve ter pelo menos 8 caracteres'),
});

/**
 * Login de usuário
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email, senha } = loginSchema.parse(req.body);

  // Busca usuário pelo email
  // Como o schema parece usar chave composta tenantId_email,
  // no login precisamos buscar pelo email com findFirst.
  const user = await prisma.user.findFirst({
    where: {
      email,
      deletedAt: null,
    },
    include: {
      tenant: true,
    },
  });

  if (!user) {
    throw new UnauthorizedError('Email ou senha incorretos');
  }

  // Verifica se usuário está ativo
  if (user.status !== 'ATIVO') {
    throw new UnauthorizedError('Usuário inativo ou bloqueado');
  }

  // Verifica senha
  const isPasswordValid = await comparePassword(senha, user.senhaHash);

  if (!isPasswordValid) {
    throw new UnauthorizedError('Email ou senha incorretos');
  }

  // Verifica se tenant está ativo (exceto SUPER_ADMIN)
  if (user.perfil !== 'SUPER_ADMIN' && user.tenant) {
    if (user.tenant.status !== 'ATIVO') {
      throw new UnauthorizedError('Empresa suspensa ou cancelada');
    }
  }

  // Gera tokens
  const accessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
    perfil: user.perfil,
    tenantId: user.tenantId,
    branchId: user.branchId,
    nome: user.nome,
  });

  const refreshTokenId = generateRandomToken();
  const refreshToken = generateRefreshToken({
    userId: user.id,
    tokenId: refreshTokenId,
  });

  // Salva refresh token no banco
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: refreshTokenId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
    },
  });

  // Atualiza último acesso
  await prisma.user.update({
    where: { id: user.id },
    data: { ultimoAcesso: new Date() },
  });

  // Registra log de auditoria
  await prisma.auditLog.create({
    data: {
      acao: 'LOGIN',
      entidadeTipo: 'USER',
      entidadeId: user.id,
      userId: user.id,
      tenantId: user.tenantId,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
      descricao: `Usuário ${user.nome} realizou login`,
    },
  });

  logger.info('User logged in', { userId: user.id, email: user.email });

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        nome: user.nome,
        email: user.email,
        perfil: user.perfil,
        tenantId: user.tenantId,
        branchId: user.branchId,
        fotoUrl: user.fotoUrl,
      },
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: 3600,
      },
    },
  });
});

/**
 * Registro de novo usuário (apenas SUPER_ADMIN ou ADMIN)
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { nome, email, senha, telefone, tenantId } = registerSchema.parse(req.body);

  // Valida força da senha
  if (!isStrongPassword(senha)) {
    const requirements = getPasswordRequirements(senha);
    throw new ValidationError('Senha não atende aos requisitos de segurança', {
      senha: requirements,
    });
  }

  let newUserTenantId: string | undefined;

  // SUPER_ADMIN pode definir tenant manualmente
  if (authReq.user?.perfil === 'SUPER_ADMIN') {
    newUserTenantId = tenantId ?? undefined;
  } else {
    // Usuários comuns só podem criar usuários no mesmo tenant
    newUserTenantId = authReq.user?.tenantId ?? undefined;
  }

  // Verifica se email já existe no mesmo tenant
  const existingUser = await prisma.user.findFirst({
    where: {
      email,
      tenantId: newUserTenantId ?? null,
      deletedAt: null,
    },
  });

  if (existingUser) {
    throw new ConflictError('Email já cadastrado');
  }

  // Hash da senha
  const senhaHash = await hashPassword(senha);

  // Cria usuário
  const user = await prisma.user.create({
    data: {
      nome,
      email,
      senhaHash,
      telefone: telefone ?? null,
      tenantId: newUserTenantId ?? null,
      perfil: 'INSPECTOR',
      status: 'ATIVO',
    },
  });

  // Registra log de auditoria
  await prisma.auditLog.create({
    data: {
      acao: 'CRIAR',
      entidadeTipo: 'USER',
      entidadeId: user.id,
      userId: authReq.user?.id,
      tenantId: newUserTenantId ?? null,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
      dadosNovos: { nome, email, perfil: 'INSPECTOR' },
      descricao: `Usuário ${nome} criado`,
    },
  });

  logger.info('User registered', { userId: user.id, email: user.email });

  res.status(201).json({
    success: true,
    data: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      perfil: user.perfil,
      tenantId: user.tenantId,
      createdAt: user.dataCriacao,
    },
    message: 'Usuário criado com sucesso',
  });
});

/**
 * Refresh token
 * POST /api/auth/refresh
 */
export const refreshToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { refreshToken: token } = refreshTokenSchema.parse(req.body);

  const decoded = verifyRefreshToken(token);

  // Verifica se o token existe no banco e não foi revogado
  const storedToken = await prisma.refreshToken.findFirst({
    where: {
      token: decoded.tokenId,
      userId: decoded.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: {
      user: {
        include: {
          tenant: true,
        },
      },
    },
  });

  if (!storedToken) {
    throw new UnauthorizedError('Refresh token inválido ou expirado');
  }

  const user = storedToken.user;

  if (user.status !== 'ATIVO') {
    throw new UnauthorizedError('Usuário inativo ou bloqueado');
  }

  const accessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
    perfil: user.perfil,
    tenantId: user.tenantId,
    branchId: user.branchId,
    nome: user.nome,
  });

  const newRefreshTokenId = generateRandomToken();
  const newRefreshToken = generateRefreshToken({
    userId: user.id,
    tokenId: newRefreshTokenId,
  });

  await prisma.refreshToken.update({
    where: { id: storedToken.id },
    data: { revokedAt: new Date() },
  });

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: newRefreshTokenId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
    },
  });

  logger.info('Token refreshed', { userId: user.id });

  res.json({
    success: true,
    data: {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: 3600,
    },
  });
});

/**
 * Logout
 * POST /api/auth/logout
 */
export const logout = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;
  const { refreshToken: token } = refreshTokenSchema.parse(req.body);

  try {
    const decoded = verifyRefreshToken(token);

    await prisma.refreshToken.updateMany({
      where: {
        token: decoded.tokenId,
        userId: decoded.userId,
      },
      data: { revokedAt: new Date() },
    });
  } catch (error) {
    logger.warn('Invalid refresh token on logout', { error });
  }

  if (authReq.user) {
    await prisma.auditLog.create({
      data: {
        acao: 'LOGOUT',
        entidadeTipo: 'USER',
        entidadeId: authReq.user.id,
        userId: authReq.user.id,
        tenantId: authReq.user.tenantId ?? null,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'] ?? null,
        descricao: `Usuário ${authReq.user.nome} realizou logout`,
      },
    });
  }

  res.json({
    success: true,
    message: 'Logout realizado com sucesso',
  });
});

/**
 * Obtém dados do usuário logado
 * GET /api/auth/me
 */
export const getMe = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;

  if (!authReq.user) {
    throw new UnauthorizedError('Usuário não autenticado');
  }

  const user = await prisma.user.findUnique({
    where: { id: authReq.user.id },
    include: {
      tenant: {
        select: {
          id: true,
          nomeFantasia: true,
          razaoSocial: true,
          logoUrl: true,
          plano: true,
        },
      },
      branch: {
        select: {
          id: true,
          nome: true,
        },
      },
    },
  });

  if (!user) {
    throw new UnauthorizedError('Usuário não encontrado');
  }

  res.json({
    success: true,
    data: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      telefone: user.telefone,
      cpf: user.cpf,
      fotoUrl: user.fotoUrl,
      perfil: user.perfil,
      status: user.status,
      ultimoAcesso: user.ultimoAcesso,
      tenant: user.tenant,
      branch: user.branch,
    },
  });
});

/**
 * Altera senha do usuário logado
 * POST /api/auth/change-password
 */
export const changePassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const authReq = req as AuthenticatedRequest;

  if (!authReq.user) {
    throw new UnauthorizedError('Usuário não autenticado');
  }

  const { senhaAtual, novaSenha } = changePasswordSchema.parse(req.body);

  if (!isStrongPassword(novaSenha)) {
    const requirements = getPasswordRequirements(novaSenha);
    throw new ValidationError('Nova senha não atende aos requisitos de segurança', {
      novaSenha: requirements,
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: authReq.user.id },
  });

  if (!user) {
    throw new UnauthorizedError('Usuário não encontrado');
  }

  const isPasswordValid = await comparePassword(senhaAtual, user.senhaHash);

  if (!isPasswordValid) {
    throw new ValidationError('Senha atual incorreta', {
      senhaAtual: ['Senha atual incorreta'],
    });
  }

  const newSenhaHash = await hashPassword(novaSenha);

  await prisma.user.update({
    where: { id: user.id },
    data: { senhaHash: newSenhaHash },
  });

  await prisma.refreshToken.updateMany({
    where: {
      userId: user.id,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      acao: 'ATUALIZAR',
      entidadeTipo: 'USER',
      entidadeId: user.id,
      userId: user.id,
      tenantId: user.tenantId,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
      descricao: 'Senha alterada',
    },
  });

  logger.info('Password changed', { userId: user.id });

  res.json({
    success: true,
    message: 'Senha alterada com sucesso. Faça login novamente.',
  });
});