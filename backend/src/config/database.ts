import { PrismaClient } from '@prisma/client';
import logger from './logger';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Configuração do Prisma Client com logging
const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'error' },
    { emit: 'event', level: 'info' },
    { emit: 'event', level: 'warn' },
  ],
});

// Event listeners para logging
prisma.$on('query', (e: any) => {
  logger.debug('Prisma Query', {
    query: e.query,
    params: e.params,
    duration: e.duration + 'ms',
  });
});

prisma.$on('error', (e: any) => {
  logger.error('Prisma Error', {
    message: e.message,
  });
});

prisma.$on('info', (e: any) => {
  logger.info('Prisma Info', {
    message: e.message,
  });
});

prisma.$on('warn', (e: any) => {
  logger.warn('Prisma Warning', {
    message: e.message,
  });
});

/**
 * Ensure .env file exists with required variables
 * Creates a default .env file if missing with DATABASE_URL, PORT, and NODE_ENV
 */
export const ensureEnvFile = async (): Promise<void> => {
  try {
    const envPath = path.join(process.cwd(), '.env');

    if (fs.existsSync(envPath)) {
      logger.info('Environment file already exists');
      return;
    }

    const defaultEnv = `# Database Configuration
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/fleetinspec?schema=public"

# Server Configuration
PORT=3000
NODE_ENV="development"

# JWT Configuration
JWT_SECRET="your-secret-key-change-in-production"

# Logger Configuration
LOG_LEVEL="debug"
`;

    fs.writeFileSync(envPath, defaultEnv, 'utf-8');
    logger.info('Default .env file created successfully');
  } catch (error) {
    logger.error('Error creating .env file', { error });
    throw error;
  }
};

/**
 * Ensure docker-compose.yml exists in backend directory
 * Creates a simple docker-compose.yml with only PostgreSQL service if missing
 */
export const ensureDockerCompose = async (): Promise<void> => {
  try {
    const backendDir = path.join(process.cwd(), '..');
    const dockerComposePath = path.join(backendDir, 'docker-compose.yml');

    if (fs.existsSync(dockerComposePath)) {
      logger.info('docker-compose.yml already exists in backend directory');
      return;
    }

    const dockerComposeContent = `version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: fleetinspec-postgres
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: fleetinspec
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
    driver: local
`;

    fs.writeFileSync(dockerComposePath, dockerComposeContent, 'utf-8');
    logger.info('Default docker-compose.yml created successfully in backend directory');
  } catch (error) {
    logger.error('Error creating docker-compose.yml', { error });
    throw error;
  }
};

/**
 * Ensure Prisma is properly set up
 * Runs prisma generate and creates initial migration if needed
 */
export const ensurePrismaSetup = async (): Promise<void> => {
  try {
    // Run prisma generate
    logger.info('Running prisma generate...');
    execSync('npx prisma generate', { stdio: 'inherit' });

    // Check if migrations directory exists
    const migrationsDir = path.join(process.cwd(), 'prisma', 'migrations');

    if (!fs.existsSync(migrationsDir)) {
      logger.info('Creating initial Prisma migration...');
      execSync('npx prisma migrate dev --name init --skip-seed', { stdio: 'inherit' });
    } else {
      logger.info('Prisma migrations already exist');
    }
  } catch (error) {
    logger.error('Error during Prisma setup', { error });
    throw error;
  }
};

/**
 * Start PostgreSQL container using docker-compose in backend directory
 * Assumes docker-compose.yml exists in backend directory
 */
export const startPostgresContainer = async (): Promise<void> => {
  const backendDir = path.join(process.cwd(), '..');
  const dockerComposePath = path.join(backendDir, 'docker-compose.yml');

  if (!fs.existsSync(dockerComposePath)) {
    logger.warn('docker-compose.yml not found in backend directory, creating it first');
    await ensureDockerCompose();
  }

  logger.info('Attempting to start PostgreSQL container');

  // determine which CLI is available
  let dockerCmd: string | null = null;
  try {
    execSync('docker-compose --version', { stdio: 'ignore' });
    dockerCmd = 'docker-compose';
  } catch {
    try {
      execSync('docker compose version', { stdio: 'ignore' });
      dockerCmd = 'docker compose';
    } catch {
      dockerCmd = null;
    }
  }

  if (!dockerCmd) {
    logger.warn('Docker CLI not available; cannot start container automatically.');
    logger.warn('Please ensure PostgreSQL is running at the DATABASE_URL or install Docker.');
    return; // not fatal, allow caller to try connecting later
  }

  try {
    logger.info(`Using '${dockerCmd}' to launch Postgres`);
    execSync(`${dockerCmd} up -d postgres`, {
      cwd: backendDir,
      stdio: 'inherit',
    });
    logger.info('PostgreSQL container start command issued');

    // Wait for Postgres readiness but do not fail startup if it never becomes ready
    await waitForPostgres(30).catch(err => {
      logger.warn('Postgres did not become ready in time', { err });
    });
  } catch (error) {
    logger.error('Error executing docker command', { error });
    // do not throw; caller may still try to connect manually
  }
}

/**
 * Wait for PostgreSQL to be ready
 * @param maxAttempts - Maximum number of connection attempts
 */
const waitForPostgres = async (maxAttempts: number = 30): Promise<void> => {
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      logger.info('PostgreSQL is ready');
      return;
    } catch (error) {
      attempts++;
      if (attempts < maxAttempts) {
        logger.debug(`Waiting for PostgreSQL... (attempt ${attempts}/${maxAttempts})`);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  throw new Error('PostgreSQL did not become ready in time');
};

/**
 * Initialize database setup
 * Runs all necessary setup functions in sequence
 */
export const initializeDatabase = async (): Promise<void> => {
  try {
    logger.info('Starting database initialization...');
    
    await ensureEnvFile();
    await ensureDockerCompose();
    await startPostgresContainer();
    await ensurePrismaSetup();
    
    logger.info('Database initialization completed successfully');
  } catch (error) {
    logger.error('Database initialization failed', { error });
    throw error;
  }
};

// Função para conectar ao banco de dados
export const connectDatabase = async (): Promise<void> => {
  try {
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error: any) {
    logger.error('Failed to connect to database', { error });
    // if connection error is P1001, attempt to start container and retry once
    if (error.code === 'P1001') {
      logger.warn('Encountered P1001; will attempt to start database container then retry');
      await startPostgresContainer();
      try {
        await prisma.$connect();
        logger.info('Database connected successfully after retry');
        return;
      } catch (err2) {
        logger.error('Retry connection failed', { err2 });
      }
    }
    throw error;
  }
};

// Função para desconectar do banco de dados
export const disconnectDatabase = async (): Promise<void> => {
  try {
    await prisma.$disconnect();
    logger.info('Database disconnected successfully');
  } catch (error) {
    logger.error('Error disconnecting from database', { error });
    throw error;
  }
};

export default prisma;
