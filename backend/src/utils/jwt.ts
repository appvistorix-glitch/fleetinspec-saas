import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import { TokenPayload, RefreshTokenPayload } from '../types';
import logger from '../config/logger';

// Configurações JWT
const JWT_SECRET: Secret = process.env.JWT_SECRET || 'default-secret-change-in-production';
const JWT_REFRESH_SECRET: Secret = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Gera um token de acesso JWT
 */
export const generateAccessToken = (payload: TokenPayload): string => {
  const options: SignOptions = {
    expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'fleetinspec-api',
    audience: 'fleetinspec-app',
  };

  return jwt.sign(payload, JWT_SECRET, options);
};

/**
 * Gera um token de refresh JWT
 */
export const generateRefreshToken = (payload: RefreshTokenPayload): string => {
  const options: SignOptions = {
    expiresIn: JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'fleetinspec-api',
    audience: 'fleetinspec-app',
  };

  return jwt.sign(payload, JWT_REFRESH_SECRET, options);
};

/**
 * Verifica e decodifica um token de acesso
 */
export const verifyAccessToken = (token: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'fleetinspec-api',
      audience: 'fleetinspec-app',
    }) as TokenPayload;
    return decoded;
  } catch (error) {
    logger.warn('Invalid access token', { error });
    throw error;
  }
};

/**
 * Verifica e decodifica um token de refresh
 */
export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET, {
      issuer: 'fleetinspec-api',
      audience: 'fleetinspec-app',
    }) as RefreshTokenPayload;
    return decoded;
  } catch (error) {
    logger.warn('Invalid refresh token', { error });
    throw error;
  }
};

/**
 * Decodifica um token sem verificar a assinatura (para debug)
 */
export const decodeToken = (token: string): unknown => {
  return jwt.decode(token);
};

/**
 * Extrai o token do header Authorization
 */
export const extractTokenFromHeader = (authHeader: string | undefined): string | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.substring(7);
};
