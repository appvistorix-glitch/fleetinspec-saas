import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { AuthenticatedRequest } from '../types';
import logger from '../config/logger';

// Configurações
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10); // 10MB
const ALLOWED_IMAGE_TYPES = (process.env.ALLOWED_IMAGE_TYPES || 'image/jpeg,image/png,image/webp').split(',');
const ALLOWED_VIDEO_TYPES = (process.env.ALLOWED_VIDEO_TYPES || 'video/mp4,video/webm').split(',');

// Garante que o diretório de upload existe
const ensureUploadDir = (dir: string): void => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

/**
 * Gera o caminho de upload baseado no tenant e entidade
 */
const getUploadPath = (req: Request, subfolder: string): string => {
  const authReq = req as AuthenticatedRequest;
  const tenantId = authReq.tenantId || 'public';
  
  const uploadPath = path.join(UPLOAD_DIR, tenantId, subfolder);
  ensureUploadDir(uploadPath);
  
  return uploadPath;
};

/**
 * Gera um nome de arquivo único
 */
const generateFilename = (originalname: string): string => {
  const timestamp = Date.now();
  const random = Math.round(Math.random() * 1e9);
  const extension = path.extname(originalname);
  return `${timestamp}-${random}${extension}`;
};

// Configuração de armazenamento
const storage = multer.diskStorage({
  destination: (req: Request, _file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
    // Determina o subfolder baseado no tipo de upload
    let subfolder = 'general';
    
    if (req.path.includes('vehicle')) {
      subfolder = 'vehicles';
    } else if (req.path.includes('inspection')) {
      subfolder = 'inspections';
    } else if (req.path.includes('damage')) {
      subfolder = 'damages';
    } else if (req.path.includes('document')) {
      subfolder = 'documents';
    } else if (req.path.includes('signature')) {
      subfolder = 'signatures';
    } else if (req.path.includes('avatar')) {
      subfolder = 'avatars';
    }
    
    const uploadPath = getUploadPath(req, subfolder);
    cb(null, uploadPath);
  },
  filename: (_req: Request, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
    const filename = generateFilename(file.originalname);
    cb(null, filename);
  },
});

/**
 * Filtro de arquivos - valida tipos permitidos
 */
const fileFilter = (
  allowedTypes: string[]
) => (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
): void => {
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de arquivo não permitido: ${file.mimetype}. Tipos aceitos: ${allowedTypes.join(', ')}`));
  }
};

// Configuração base do multer
const createMulterConfig = (options: {
  allowedTypes: string[];
  maxSize?: number;
  single?: string;
  array?: { fieldname: string; maxCount: number };
}) => {
  const config: multer.Options = {
    storage,
    fileFilter: fileFilter(options.allowedTypes),
    limits: {
      fileSize: options.maxSize || MAX_FILE_SIZE,
    },
  };

  const upload = multer(config);

  if (options.single) {
    return upload.single(options.single);
  }

  if (options.array) {
    return upload.array(options.array.fieldname, options.array.maxCount);
  }

  return upload;
};

/**
 * Middleware para upload de imagem única
 */
export const uploadImage = (fieldname: string = 'image') => {
  return createMulterConfig({
    allowedTypes: ALLOWED_IMAGE_TYPES,
    single: fieldname,
  });
};

/**
 * Middleware para upload de múltiplas imagens
 */
export const uploadImages = (fieldname: string = 'images', maxCount: number = 10) => {
  return createMulterConfig({
    allowedTypes: ALLOWED_IMAGE_TYPES,
    array: { fieldname, maxCount },
  });
};

/**
 * Middleware para upload de vídeo único
 */
export const uploadVideo = (fieldname: string = 'video') => {
  return createMulterConfig({
    allowedTypes: ALLOWED_VIDEO_TYPES,
    maxSize: 100 * 1024 * 1024, // 100MB para vídeos
    single: fieldname,
  });
};

/**
 * Middleware para upload de documento
 */
export const uploadDocument = (fieldname: string = 'document') => {
  return createMulterConfig({
    allowedTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
    ],
    maxSize: 20 * 1024 * 1024, // 20MB para documentos
    single: fieldname,
  });
};

/**
 * Middleware para upload de assinatura (base64 ou imagem)
 */
export const uploadSignature = (fieldname: string = 'signature') => {
  return createMulterConfig({
    allowedTypes: ['image/png', 'image/svg+xml'],
    maxSize: 5 * 1024 * 1024, // 5MB para assinaturas
    single: fieldname,
  });
};

/**
 * Middleware para múltiplos campos de upload
 */
export const uploadMixed = (fields: multer.Field[]) => {
  const upload = multer({
    storage,
    fileFilter: fileFilter([...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES]),
    limits: {
      fileSize: MAX_FILE_SIZE,
    },
  });

  return upload.fields(fields);
};

/**
 * Processa erro de upload do multer
 */
export const handleUploadError = (error: any, req: Request, res: any, next: any): void => {
  if (error instanceof multer.MulterError) {
    logger.warn('Upload error', { error: error.message, code: error.code });
    
    let message = 'Erro no upload do arquivo';
    
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        message = `Arquivo muito grande. Tamanho máximo: ${MAX_FILE_SIZE / 1024 / 1024}MB`;
        break;
      case 'LIMIT_FILE_COUNT':
        message = 'Número máximo de arquivos excedido';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = 'Campo de arquivo não esperado';
        break;
      case 'LIMIT_PART_COUNT':
        message = 'Número máximo de partes excedido';
        break;
    }
    
    res.status(400).json({
      success: false,
      error: {
        code: 'UPLOAD_ERROR',
        message,
      },
    });
    return;
  }

  if (error) {
    logger.warn('File filter error', { error: error.message });
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_FILE_TYPE',
        message: error.message,
      },
    });
    return;
  }

  next();
};

/**
 * Remove um arquivo de upload
 */
export const removeUploadedFile = (filepath: string): void => {
  try {
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
      logger.info('File removed', { filepath });
    }
  } catch (error) {
    logger.error('Error removing file', { filepath, error });
  }
};

/**
 * Gera URL pública para arquivo
 */
export const getFileUrl = (req: Request, filename: string, subfolder: string = 'general'): string => {
  const authReq = req as AuthenticatedRequest;
  const tenantId = authReq.tenantId || 'public';
  const apiUrl = process.env.API_URL || `${req.protocol}://${req.get('host')}`;
  
  return `${apiUrl}/uploads/${tenantId}/${subfolder}/${filename}`;
};
