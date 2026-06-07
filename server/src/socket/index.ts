import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { logger } from '@/config/logger';
import { SocketService } from '@/services';

export const setupSocketIO = (httpServer: HttpServer): Server => {
  const io = SocketService.initialize(httpServer);

  logger.info('Socket.IO server initialized');
  return io;
};
