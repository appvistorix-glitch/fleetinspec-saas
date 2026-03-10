import { Request } from 'express';
import { UserPerfil, Tenant, User } from '@prisma/client';

// =====================================================
// TIPOS DE AUTENTICAÇÃO
// =====================================================

export interface AuthenticatedUser {
  id: string;
  email: string;
  perfil: UserPerfil;
  tenantId: string | null;
  branchId: string | null;
  nome: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  tenantId?: string;
}

export interface TokenPayload {
  userId: string;
  email: string;
  perfil: UserPerfil;
  tenantId: string | null;
  branchId: string | null;
  nome: string;
}

export interface RefreshTokenPayload {
  userId: string;
  tokenId: string;
}

// =====================================================
// TIPOS DE RESPOSTA DA API
// =====================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ResponseMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string[]>;
  stack?: string;
}

export interface ResponseMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  hasNext?: boolean;
  hasPrev?: boolean;
}

// =====================================================
// TIPOS DE PAGINAÇÃO E FILTROS
// =====================================================

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface SortParams {
  field: string;
  order: 'asc' | 'desc';
}

export interface FilterParams {
  [key: string]: string | string[] | number | boolean | undefined;
}

export interface QueryParams {
  pagination: PaginationParams;
  sort?: SortParams;
  filters?: FilterParams;
  search?: string;
}

// =====================================================
// TIPOS DE UPLOAD
// =====================================================

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
  buffer?: Buffer;
}

export interface FileMetadata {
  url: string;
  thumbnailUrl?: string;
  nomeArquivo: string;
  tamanhoBytes: number;
  mimeType: string;
  width?: number;
  height?: number;
}

// =====================================================
// TIPOS DE VISTORIA
// =====================================================

export interface InspectionCreateData {
  vehicleId: string;
  templateId: string;
  tipo: string;
  condutorId?: string;
  condutorNomeExterno?: string;
  condutorCpfExterno?: string;
  kmInicial?: number;
  kmFinal?: number;
  nivelCombustivel?: string;
  observacoesGerais?: string;
  latitude?: number;
  longitude?: number;
}

export interface InspectionResponseData {
  itemId: string;
  resposta: string;
  respostaTexto?: string;
  observacoes?: string;
  fotos?: string[];
}

export interface DamageCreateData {
  tipo: string;
  localizacao: string;
  lado?: string;
  descricao: string;
  severidade: string;
  fotos?: UploadedFile[];
}

// =====================================================
// TIPOS DE RELATÓRIO
// =====================================================

export interface ReportFilter {
  tenantId: string;
  startDate?: Date;
  endDate?: Date;
  branchId?: string;
  vehicleId?: string;
  userId?: string;
  status?: string;
  tipo?: string;
}

export interface DashboardKPIs {
  totalVeiculos: number;
  veiculosDisponiveis: number;
  veiculosEmUso: number;
  veiculosManutencao: number;
  totalVistoriasMes: number;
  vistoriasHoje: number;
  avariasPendentes: number;
  documentosVencendo: number;
}

// =====================================================
// TIPOS DE CHECKLIST
// =====================================================

export interface ChecklistItemData {
  pergunta: string;
  descricao?: string;
  ordem: number;
  tipoResposta: string;
  obrigatorio: boolean;
  peso: number;
  opcoes?: Array<{ valor: string; label: string }>;
  fotoObrigatoria: boolean;
  maxFotos: number;
  observacaoObrigatoria: boolean;
  observacaoCondicional: boolean;
}

export interface ChecklistSectionData {
  nome: string;
  descricao?: string;
  ordem: number;
  obrigatoria: boolean;
  items: ChecklistItemData[];
}

export interface ChecklistTemplateData {
  nome: string;
  descricao?: string;
  tipoVistoria: string;
  tipoVeiculo: string[];
  sections: ChecklistSectionData[];
}

// =====================================================
// TIPOS DE NOTIFICAÇÃO
// =====================================================

export interface NotificationData {
  tipo: string;
  titulo: string;
  mensagem: string;
  entidadeTipo?: string;
  entidadeId?: string;
  link?: string;
}

// =====================================================
// TIPOS DE AUDITORIA
// =====================================================

export interface AuditLogData {
  acao: string;
  entidadeTipo: string;
  entidadeId: string;
  dadosAnteriores?: Record<string, unknown>;
  dadosNovos?: Record<string, unknown>;
  descricao?: string;
}

// =====================================================
// TIPOS DE ERRO CUSTOMIZADOS
// =====================================================

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    code: string = 'INTERNAL_ERROR',
    statusCode: number = 500,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, string[]>) {
    super(message, 'VALIDATION_ERROR', 400, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Não autorizado') {
    super(message, 'UNAUTHORIZED', 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Acesso negado') {
    super(message, 'FORBIDDEN', 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Recurso não encontrado') {
    super(message, 'NOT_FOUND', 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'CONFLICT', 409);
  }
}
