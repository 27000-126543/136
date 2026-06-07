import { io, type Socket } from 'socket.io-client';
import { useStore } from '@/store';
import type { SocketEvent, Announcement } from '@/types';

class SocketService {
  private socket: Socket | null = null;

  connect(): Socket {
    if (this.socket && this.socket.connected) {
      return this.socket;
    }

    const token = localStorage.getItem('token');

    this.socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: {
        token: token ? `Bearer ${token}` : undefined,
      },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      useStore.getState().setConnected(true);
    });

    this.socket.on('disconnect', () => {
      useStore.getState().setConnected(false);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      useStore.getState().setConnected(false);
    });

    this.socket.on('announcement:new', (data: Announcement) => {
      useStore.getState().addAnnouncement(data);
    });

    this.socket.on('task:progress', (data: SocketEvent['task:progress']) => {
      console.log('Task progress:', data);
    });

    this.socket.on('war:update', (data: SocketEvent['war:update']) => {
      console.log('War update:', data);
    });

    this.socket.on('sect:update', (data: SocketEvent['sect:update']) => {
      console.log('Sect update:', data);
    });

    this.socket.on('trade:new', (data: SocketEvent['trade:new']) => {
      console.log('New trade:', data);
    });

    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      useStore.getState().setConnected(false);
    }
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  on<T extends keyof SocketEvent>(event: T, handler: (data: SocketEvent[T]) => void): void {
    if (this.socket) {
      this.socket.on(event as string, handler as (...args: any[]) => void);
    }
  }

  off<T extends keyof SocketEvent>(event: T, handler: (data: SocketEvent[T]) => void): void {
    if (this.socket) {
      this.socket.off(event as string, handler as (...args: any[]) => void);
    }
  }

  emit<T extends keyof SocketEvent>(event: T, data: SocketEvent[T]): void {
    if (this.socket && this.socket.connected) {
      this.socket.emit(event, data);
    }
  }
}

export const socketService = new SocketService();

export default socketService;
