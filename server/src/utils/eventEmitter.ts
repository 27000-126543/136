import { Server as SocketIOServer } from 'socket.io';
import { logger } from '@/config/logger';

class EventEmitter {
  private io: SocketIOServer | null = null;

  setIO(io: SocketIOServer): void {
    this.io = io;
  }

  emit(channel: string, event: string, data: unknown): void {
    if (this.io) {
      this.io.to(channel).emit(event, data);
      logger.debug(`Event emitted: ${channel}:${event}`, { data });
    } else {
      logger.warn('Socket.IO not initialized, event not emitted', { channel, event });
    }
  }

  broadcast(event: string, data: unknown): void {
    if (this.io) {
      this.io.emit(event, data);
      logger.debug(`Broadcast event: ${event}`, { data });
    } else {
      logger.warn('Socket.IO not initialized, broadcast not sent', { event });
    }
  }

  emitToUser(userId: string, event: string, data: unknown): void {
    this.emit(`user:${userId}`, event, data);
  }

  emitToSect(sectId: string, event: string, data: unknown): void {
    this.emit(`sect:${sectId}`, event, data);
  }
}

export const eventEmitter = new EventEmitter();

export enum SectEvents {
  SECT_CREATED = 'sect:created',
  SECT_UPDATED = 'sect:updated',
  SECT_DISBANDED = 'sect:disbanded',
  MEMBER_JOINED = 'sect:member_joined',
  MEMBER_LEFT = 'sect:member_left',
  MEMBER_KICKED = 'sect:member_kicked',
  MEMBER_ROLE_CHANGED = 'sect:member_role_changed',
  DISCIPLE_RECRUITED = 'sect:disciple_recruited',
  DISCIPLE_DEFECTED = 'sect:disciple_defected',
  REPUTATION_UPDATED = 'sect:reputation_updated',
  SKILL_LEAKED = 'sect:skill_leaked',
}

export enum DiscipleEvents {
  DISCIPLE_CREATED = 'disciple:created',
  DISCIPLE_UPDATED = 'disciple:updated',
  DISCIPLE_PROMOTED = 'disciple:promoted',
  SKILL_ADDED = 'disciple:skill_added',
  SKILL_REMOVED = 'disciple:skill_removed',
  LOYALTY_CHANGED = 'disciple:loyalty_changed',
  POWER_UPDATED = 'disciple:power_updated',
}

export default eventEmitter;
