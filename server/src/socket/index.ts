import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { logger } from '@/config/logger';
import { AuthService, SocketService } from '@/services';
import { corsConfig } from '@/middleware/common';

export const setupSocketIO = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: corsConfig,
    pingInterval: 10000,
    pingTimeout: 5000,
    maxHttpBufferSize: 1e6,
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket: Socket, next) => {
    try {
      await AuthService.authenticateSocket(socket, next);
    } catch (error) {
      logger.error('Socket authentication error:', error);
      next(new Error('认证失败'));
    }
  });

  io.on('connection', (socket: Socket) => {
    logger.debug(`Socket connected: ${socket.id}`, { userId: socket.data.userId });

    SocketService.handleConnection(socket, io);

    socket.on('join:sect', (sectId: string) => {
      SocketService.joinSectRoom(socket, sectId);
    });

    socket.on('leave:sect', (sectId: string) => {
      SocketService.leaveSectRoom(socket, sectId);
    });

    socket.on('task:update', (data: { taskId: string; progress: number; position: { x: number; y: number } }) => {
      SocketService.emitTaskProgress(data.taskId, data.progress, data.position);
    });

    socket.on('war:action', (data: { warId: string; action: string; payload?: any }) => {
      SocketService.emitWarUpdate(data.warId, {
        action: data.action,
        payload: data.payload,
        userId: socket.data.userId,
      });
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.id}`, { userId: socket.data.userId });
      SocketService.handleDisconnect(socket);
    });
  });

  SocketService.initialize(io);

  logger.info('Socket.IO server initialized');
  return io;
};
