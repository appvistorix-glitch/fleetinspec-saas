import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';

// Configuração de ambiente
dotenv.config();

// Importações internas
import { initializeDatabase, connectDatabase } from './config/database';
import logger, { morganStream } from './config/logger';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

// Configurações
const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'development';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Inicializa aplicação Express
const app = express();

// =====================================================
// MIDDLEWARES DE SEGURANÇA
// =====================================================

// Helmet - Configurações de segurança HTTP
app.use(helmet({
  contentSecurityPolicy: NODE_ENV === 'production',
  crossOriginEmbedderPolicy: NODE_ENV === 'production',
}));

// CORS
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Id'],
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Muitas requisições, tente novamente mais tarde',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// =====================================================
// MIDDLEWARES DE LOG E PARSING
// =====================================================

// Morgan - Logging de requisições HTTP
app.use(morgan(NODE_ENV === 'development' ? 'dev' : 'combined', {
  stream: morganStream,
  skip: (req) => req.path === '/health', // Não loga health checks
}));

// Compression - Compressão de respostas
app.use(compression());

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// =====================================================
// ROTAS ESTÁTICAS
// =====================================================

// Servir arquivos de upload
const uploadDir = process.env.UPLOAD_DIR || './uploads';
app.use('/uploads', express.static(path.resolve(uploadDir)));

// =====================================================
// ROTAS DA API
// =====================================================

app.use('/api', routes);

// =====================================================
// TRATAMENTO DE ERROS
// =====================================================

// Rota não encontrada
app.use(notFoundHandler);

// Handler de erros global
app.use(errorHandler);

// =====================================================
// INICIALIZAÇÃO DO SERVIDOR
// =====================================================

const startServer = async (): Promise<void> => {
  try {
    // Inicializa ambiente de banco e, se necessário, sobe o container
    await initializeDatabase();

    // Conecta ao banco de dados
    await connectDatabase();

    // Inicia servidor
    const server = app.listen(PORT, () => {
      logger.info(`Server started`, {
        port: PORT,
        environment: NODE_ENV,
        apiUrl: process.env.API_URL || `http://localhost:${PORT}`,
      });
    });

    // Graceful shutdown
    const gracefulShutdown = (signal: string) => {
      logger.info(`${signal} received. Starting graceful shutdown...`);
      
      server.close(async () => {
        logger.info('HTTP server closed');
        
        // Fecha conexão com banco de dados
        const { disconnectDatabase } = await import('./config/database');
        await disconnectDatabase();
        
        logger.info('Graceful shutdown completed');
        process.exit(0);
      });

      // Força shutdown após 30 segundos
      setTimeout(() => {
        logger.error('Forced shutdown due to timeout');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
};

// Inicia servidor
startServer();

export default app;
