import { create } from 'zustand';
import type { User, Sect, Announcement } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  setUser: (user: User) => void;
}

interface SectState {
  currentSect: Sect | null;
  setCurrentSect: (sect: Sect | null) => void;
  clearCurrentSect: () => void;
}

interface UiState {
  loading: boolean;
  sidebarCollapsed: boolean;
  announcements: Announcement[];
  setLoading: (loading: boolean) => void;
  toggleSidebar: () => void;
  addAnnouncement: (announcement: Announcement) => void;
  clearAnnouncements: () => void;
}

interface SocketState {
  connected: boolean;
  setConnected: (connected: boolean) => void;
}

interface RootState extends AuthState, SectState, UiState, SocketState {}

const getInitialToken = (): string | null => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('token');
  }
  return null;
};

const getInitialUser = (): User | null => {
  if (typeof window !== 'undefined') {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        return JSON.parse(userStr) as User;
      } catch {
        return null;
      }
    }
  }
  return null;
};

export const useStore = create<RootState>((set) => ({
  user: getInitialUser(),
  token: getInitialToken(),
  isAuthenticated: !!getInitialToken(),
  currentSect: null,
  loading: false,
  sidebarCollapsed: false,
  announcements: [],
  connected: false,

  login: (token: string, user: User) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ token: null, user: null, isAuthenticated: false, currentSect: null });
  },

  setUser: (user: User) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },

  setCurrentSect: (sect: Sect | null) => set({ currentSect: sect }),
  clearCurrentSect: () => set({ currentSect: null }),

  setLoading: (loading: boolean) => set({ loading }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  addAnnouncement: (announcement: Announcement) =>
    set((state) => ({
      announcements: [announcement, ...state.announcements].slice(0, 50),
    })),
  clearAnnouncements: () => set({ announcements: [] }),

  setConnected: (connected: boolean) => set({ connected }),
}));

export const useAuthStore = () =>
  useStore((state) => ({
    user: state.user,
    token: state.token,
    isAuthenticated: state.isAuthenticated,
    login: state.login,
    logout: state.logout,
    setUser: state.setUser,
  }));

export const useSectStore = () =>
  useStore((state) => ({
    currentSect: state.currentSect,
    setCurrentSect: state.setCurrentSect,
    clearCurrentSect: state.clearCurrentSect,
  }));

export const useUiStore = () =>
  useStore((state) => ({
    loading: state.loading,
    sidebarCollapsed: state.sidebarCollapsed,
    announcements: state.announcements,
    setLoading: state.setLoading,
    toggleSidebar: state.toggleSidebar,
    addAnnouncement: state.addAnnouncement,
    clearAnnouncements: state.clearAnnouncements,
  }));

export const useSocketStore = () =>
  useStore((state) => ({
    connected: state.connected,
    setConnected: state.setConnected,
  }));
