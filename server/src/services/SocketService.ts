import { Server as SocketIOServer, Socket, Namespace } from 'socket.io';
import { Server } from 'http';
import { Announcement, AnnouncementType } from '@/models';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { config } from '@/config';
import { AuthService } from './AuthService';
import { eventEmitter } from '@/utils/eventEmitter';
import { REDIS_KEYS } from '@shared/types';

interface SocketData {
  userId: string;
  username: string;
  sectId?: string;
  role?: string;
  connectedAt: number;
}

interface WarUpdateData {
  type: string;
  warId: string;
  [key: string]: unknown;
}

interface TaskProgressData {
  taskId: string;
  progress: number;
  status: string;
  message?: string;
}

export class SocketService {
  private static io: SocketIOServer | null = null;
  private static readonly PING_INTERVAL = 25000;
  private static readonly PING_TIMEOUT = 60000;
  private static readonly MAX_HTTP_BUFFER_SIZE = 1e6;

  static initialize(server: Server): SocketIOServer {
    logger.info('初始化 Socket.IO 服务...');

    this.io = new SocketIOServer(server, {
      cors: {
        origin: config.security.corsOrigin,
        methods: ['GET', 'POST'],
        credentials: true,
      },
      pingInterval: this.PING_INTERVAL,
      pingTimeout: this.PING_TIMEOUT,
      maxHttpBufferSize: this.MAX_HTTP_BUFFER_SIZE,
      transports: ['websocket', 'polling'],
      allowUpgrades: true,
    });

    this.setupRedisAdapter();
    this.setupMiddleware();
    this.setupEventHandlers();

    eventEmitter.setIO(this.io);

    logger.info('Socket.IO 服务初始化完成');

    return this.io;
  }

  private static async setupRedisAdapter(): Promise<void> {
    try {
      // @ts-ignore - 可选依赖，运行时加载
      const adapterModule = await import('@socket.io/redis-adapter');
      const createAdapter = (adapterModule as { createAdapter: (pubClient: unknown, subClient: unknown) => unknown }).createAdapter;
      const pubClient = redis.getClient().duplicate();
      const subClient = redis.getSubscriber().duplicate();

      await Promise.all([
        new Promise<void>((resolve, reject) => {
          pubClient.on('ready', resolve);
          pubClient.on('error', reject);
        }),
        new Promise<void>((resolve, reject) => {
          subClient.on('ready', resolve);
          subClient.on('error', reject);
        }),
      ]);

      // @ts-ignore - 适配器类型
      this.io?.adapter(createAdapter(pubClient, subClient));
      logger.info('Socket.IO Redis 适配器初始化完成');
    } catch (error) {
      logger.warn('Socket.IO Redis 适配器未安装，将使用默认适配器:', error);
    }
  }

  private static setupMiddleware(): void {
    if (!this.io) return;

    this.io.use(async (socket: Socket, next) => {
      try {
        await AuthService.authenticateSocket(socket, next);
      } catch (error) {
        logger.error('Socket 中间件认证失败:', error);
        next(createError('认证失败', 401, 'AUTH_FAILED'));
      }
    });
  }

  private static setupEventHandlers(): void {
    if (!this.io) return;

    this.io.on('connection', (socket: Socket) => {
      this.handleConnection(socket);

      socket.on('disconnect', (reason) => {
        this.handleDisconnect(socket, reason);
      });

      socket.on('sect:join', ({ sectId }, callback) => {
        try {
          this.joinSectRoom(socket, sectId);
          callback?.({ success: true });
        } catch (error) {
          logger.error('加入门派房间失败:', error);
          callback?.({ success: false, error: (error as Error).message });
        }
      });

      socket.on('sect:leave', ({ sectId }, callback) => {
        try {
          this.leaveSectRoom(socket, sectId);
          callback?.({ success: true });
        } catch (error) {
          logger.error('离开门派房间失败:', error);
          callback?.({ success: false, error: (error as Error).message });
        }
      });

      socket.on('war:join', ({ warId }, callback) => {
        try {
          socket.join(`war:${warId}`);
          logger.debug(`用户加入战斗房间: userId=${socket.data.userId}, warId=${warId}`);
          callback?.({ success: true });
        } catch (error) {
          callback?.({ success: false, error: (error as Error).message });
        }
      });

      socket.on('war:leave', ({ warId }, callback) => {
        try {
          socket.leave(`war:${warId}`);
          logger.debug(`用户离开战斗房间: userId=${socket.data.userId}, warId=${warId}`);
          callback?.({ success: true });
        } catch (error) {
          callback?.({ success: false, error: (error as Error).message });
        }
      });

      socket.on('user:join', ({ userId }, callback) => {
        try {
          socket.join(`user:${userId}`);
          callback?.({ success: true });
        } catch (error) {
          callback?.({ success: false, error: (error as Error).message });
        }
      });

      socket.on('error', (error) => {
        logger.error('Socket 错误:', {
          userId: socket.data.userId,
          error: error.message,
        });
      });
    });
  }

  static handleConnection(socket: Socket): void {
    const socketData = socket.data as SocketData;
    const userId = socketData.userId;

    socket.data.connectedAt = Date.now();

    socket.join(`user:${userId}`);

    if (socketData.sectId) {
      socket.join(`sect:${socketData.sectId}`);
    }

    logger.info(`客户端连接: userId=${userId}, socketId=${socket.id}`);

    this.broadcastToAll('user:online', {
      userId,
      username: socketData.username,
      timestamp: new Date(),
    });
  }

  static handleDisconnect(socket: Socket, reason: string): void {
    const socketData = socket.data as SocketData;
    const userId = socketData.userId;

    if (!userId) return;

    logger.info(`客户端断开: userId=${userId}, reason=${reason}, socketId=${socket.id}`);

    const connectedSockets = this.io?.sockets.adapter.rooms.get(`user:${userId}`);
    if (!connectedSockets || connectedSockets.size === 0) {
      AuthService.markUserOffline(userId).catch((error) => {
        logger.error('标记用户离线失败:', error);
      });

      this.broadcastToAll('user:offline', {
        userId,
        username: socketData.username,
        timestamp: new Date(),
      });
    }
  }

  static joinSectRoom(socket: Socket, sectId: string): void {
    const socketData = socket.data as SocketData;

    if (!sectId) {
      throw createError('门派ID不能为空', 400, 'INVALID_SECT_ID');
    }

    if (socketData.sectId && socketData.sectId !== sectId) {
      socket.leave(`sect:${socketData.sectId}`);
    }

    socket.join(`sect:${sectId}`);
    socket.data.sectId = sectId;

    logger.debug(`用户加入门派房间: userId=${socketData.userId}, sectId=${sectId}`);
  }

  static leaveSectRoom(socket: Socket, sectId: string): void {
    const socketData = socket.data as SocketData;

    if (!sectId) {
      throw createError('门派ID不能为空', 400, 'INVALID_SECT_ID');
    }

    socket.leave(`sect:${sectId}`);

    if (socketData.sectId === sectId) {
      socket.data.sectId = undefined;
    }

    logger.debug(`用户离开门派房间: userId=${socketData.userId}, sectId=${sectId}`);
  }

  static broadcastToSect(sectId: string, event: string, data: unknown): void {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法广播到门派');
      return;
    }

    if (!sectId) {
      throw createError('门派ID不能为空', 400, 'INVALID_SECT_ID');
    }

    this.io.to(`sect:${sectId}`).emit(event, {
      ...(typeof data === 'object' && data !== null ? data : { data }),
      timestamp: new Date(),
    });

    logger.debug(`广播到门派: sectId=${sectId}, event=${event}`);
  }

  static broadcastToAll(event: string, data: unknown): void {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法全服广播');
      return;
    }

    this.io.emit(event, {
      ...(typeof data === 'object' && data !== null ? data : { data }),
      timestamp: new Date(),
    });

    logger.debug(`全服广播: event=${event}`);
  }

  static sendToUser(userId: string, event: string, data: unknown): void {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法发送消息给用户');
      return;
    }

    if (!userId) {
      throw createError('用户ID不能为空', 400, 'INVALID_USER_ID');
    }

    this.io.to(`user:${userId}`).emit(event, {
      ...(typeof data === 'object' && data !== null ? data : { data }),
      timestamp: new Date(),
    });

    logger.debug(`发送消息给用户: userId=${userId}, event=${event}`);
  }

  static emitTaskProgress(taskId: string, progress: TaskProgressData): void {
    if (!taskId) {
      throw createError('任务ID不能为空', 400, 'INVALID_TASK_ID');
    }

    const data = {
      taskId,
      progress: progress.progress,
      status: progress.status,
      message: progress.message,
      timestamp: new Date(),
    };

    this.broadcastToAll('task:progress', data);

    redis.set(
      REDIS_KEYS.TASK_PROGRESS(taskId),
      JSON.stringify(data),
      3600
    ).catch((error) => {
      logger.error('缓存任务进度失败:', error);
    });

    logger.debug(`发送任务进度: taskId=${taskId}, progress=${progress.progress}%`);
  }

  static emitWarUpdate(warId: string, data: WarUpdateData): void {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法发送战斗更新');
      return;
    }

    if (!warId) {
      throw createError('战斗ID不能为空', 400, 'INVALID_WAR_ID');
    }

    const updateData = {
      ...data,
      warId,
      timestamp: new Date(),
    };

    this.io.to(`war:${warId}`).emit('war:update', updateData);

    logger.debug(`发送战斗更新: warId=${warId}, type=${data.type}`);
  }

  static async emitAnnouncement(announcement: Announcement): Promise<void> {
    const announcementData = {
      id: announcement.id,
      title: announcement.title,
      content: announcement.content,
      type: announcement.type,
      relatedId: announcement.relatedId,
      createdAt: announcement.createdAt,
      timestamp: new Date(),
    };

    this.broadcastToAll('announcement:new', announcementData);

    logger.info(`发送公告: id=${announcement.id}, title=${announcement.title}, type=${announcement.type}`);
  }

  static getConnectedUsers(): number {
    if (!this.io) {
      return 0;
    }

    const sockets = this.io.sockets.sockets;
    return sockets.size;
  }

  static getIO(): SocketIOServer {
    if (!this.io) {
      throw createError('Socket.IO 未初始化', 500, 'SOCKET_NOT_INITIALIZED');
    }

    return this.io;
  }

  static getNamespace(name: string): Namespace {
    if (!this.io) {
      throw createError('Socket.IO 未初始化', 500, 'SOCKET_NOT_INITIALIZED');
    }

    return this.io.of(name);
  }

  static async disconnectUser(userId: string): Promise<void> {
    if (!this.io) return;

    const sockets = await this.io.in(`user:${userId}`).fetchSockets();

    for (const socket of sockets) {
      socket.disconnect(true);
      logger.debug(`强制断开用户连接: userId=${userId}, socketId=${socket.id}`);
    }

    await AuthService.markUserOffline(userId);
  }

  static async getSectConnectedUsers(sectId: string): Promise<string[]> {
    if (!this.io || !sectId) {
      return [];
    }

    const sockets = await this.io.in(`sect:${sectId}`).fetchSockets();
    const userIds = new Set<string>();

    for (const socket of sockets) {
      const socketData = socket.data as SocketData;
      if (socketData.userId) {
        userIds.add(socketData.userId);
      }
    }

    return Array.from(userIds);
  }

  static async broadcastSystemAnnouncement(
    title: string,
    content: string,
    relatedId?: string
  ): Promise<Announcement> {
    const announcement = await Announcement.create({
      title,
      content,
      type: AnnouncementType.SYSTEM,
      relatedId,
    });

    await this.emitAnnouncement(announcement);

    return announcement;
  }

  static shutdown(): void {
    if (!this.io) return;

    logger.info('关闭 Socket.IO 服务...');

    this.io.close(() => {
      logger.info('Socket.IO 服务已关闭');
    });

    this.io = null;
  }
}

export default SocketService;
