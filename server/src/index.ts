import 'reflect-metadata';
import 'module-alias/register';
import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { config } from '@/config';
import { logger } from '@/config/logger';
import { connectDatabase } from '@/config/database';
import { redis } from '@/config/redis';

import { requestLogger, rateLimiter, corsConfig } from '@/middleware/common';
import { errorHandler, notFoundHandler } from '@/middleware/errorHandler';

import routes from '@/routes';
import { setupSocketIO } from '@/socket';
import { cronScheduler } from '@/cron';

const app = express();
const server = http.createServer(app);

app.use(helmet());
app.use(cors(corsConfig));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('combined', { stream: { write: (msg) => logger.http(msg.trim()) } }));
app.use(requestLogger);
app.use(rateLimiter(100, 60000));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.env,
  });
});

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

const io = setupSocketIO(server);

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();
    logger.info('Database connected successfully');

    await redis.getClient().ping();
    logger.info('Redis connected successfully');

    cronScheduler.start();
    logger.info('Cron scheduler started');

    const PORT = config.port;
    server.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`📊 Environment: ${config.env}`);
      logger.info(`🔗 API URL: http://localhost:${PORT}/api`);
      logger.info(`🩺 Health check: http://localhost:${PORT}/health`);
    });

    const gracefulShutdown = async (signal: string): Promise<void> => {
      logger.info(`Received ${signal}, starting graceful shutdown...`);

      server.close(() => {
        logger.info('HTTP server closed');
      });

      cronScheduler.stop();
      logger.info('Cron scheduler stopped');

      await redis.disconnect();
      logger.info('Redis disconnected');

      process.exit(0);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

export { app, server, io, startServer };
