import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { message } from 'antd';
import type {
  ApiResponse,
  PaginatedResponse,
  User,
  Sect,
  Disciple,
  Building,
  Skill,
  Task,
  War,
  Trade,
  Bounty,
  WeeklyReport,
  LeaderboardEntry,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  CreateSectRequest,
  PublishTaskRequest,
  ListItemRequest,
  PriceSuggestion,
  WarReport,
  BuildingContribution,
  CombatStats,
  DiscipleSkill,
  RecruitmentThreshold,
  BuildingUpgradeCost,
  CultivationResult,
  PowerRadar,
} from '@/types';

const baseURL = '/api';

const instance: AxiosInstance = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

instance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

instance.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;
      if (status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        message.error('登录已过期，请重新登录');
      } else if (status === 403) {
        message.error(data?.error || '没有权限访问');
      } else if (status === 404) {
        message.error(data?.error || '请求的资源不存在');
      } else if (status >= 500) {
        message.error('服务器错误，请稍后重试');
      } else {
        message.error(data?.error || data?.message || error.message);
      }
    } else if (error.request) {
      message.error('网络错误，请检查网络连接');
    } else {
      message.error(error.message || '请求失败');
    }
    return Promise.reject(error);
  }
);

const responseHandler = <T>(response: AxiosResponse<ApiResponse<T>>): T => {
  return response.data.data as T;
};

export const authApi = {
  login: (data: LoginRequest) =>
    instance.post<ApiResponse<LoginResponse>>('/auth/login', data).then((res) => responseHandler<LoginResponse>(res)),

  register: (data: RegisterRequest) =>
    instance.post<ApiResponse<LoginResponse>>('/auth/register', data).then((res) => responseHandler<LoginResponse>(res)),

  logout: () => instance.post<ApiResponse<void>>('/auth/logout').then(() => undefined),

  getMe: () =>
    instance.get<ApiResponse<User>>('/auth/me').then((res) => responseHandler<User>(res)),

  updateProfile: (data: { nickname?: string; avatar?: string }) =>
    instance.put<ApiResponse<User>>('/auth/profile', data).then((res) => responseHandler<User>(res)),

  changePassword: (data: { oldPassword: string; newPassword: string }) =>
    instance.post<ApiResponse<void>>('/auth/change-password', data).then(() => undefined),

  getOnlineUsers: () =>
    instance.get<ApiResponse<{ count: number }>>('/auth/online-users').then((res) => responseHandler<{ count: number }>(res)),
};

export const sectApi = {
  create: (data: CreateSectRequest) =>
    instance.post<ApiResponse<Sect>>('/sect/create', data).then((res) => responseHandler<Sect>(res)),

  join: (sectId: string) =>
    instance.post<ApiResponse<User>>('/sect/join', { sectId }).then((res) => responseHandler<User>(res)),

  leave: () =>
    instance.post<ApiResponse<void>>('/sect/leave').then(() => undefined),

  getSect: (sectId: string) =>
    instance.get<ApiResponse<Sect>>(`/sect/${sectId}`).then((res) => responseHandler<Sect>(res)),

  getMySect: () =>
    instance.get<ApiResponse<Sect>>('/sect/my-sect').then((res) => responseHandler<Sect>(res)),

  listSects: (params?: { page?: number; pageSize?: number; purpose?: string; style?: string; sortBy?: string; sortOrder?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Sect>>>('/sect/list', { params })
      .then((res) => responseHandler<PaginatedResponse<Sect>>(res)),

  updateSect: (sectId: string, data: { name?: string; description?: string; purpose?: string; style?: string }) =>
    instance.put<ApiResponse<Sect>>(`/sect/${sectId}`, data).then((res) => responseHandler<Sect>(res)),

  disband: () =>
    instance.post<ApiResponse<void>>('/sect/disband').then(() => undefined),

  getRecruitmentThreshold: (sectId: string) =>
    instance.get<ApiResponse<RecruitmentThreshold>>(`/sect/${sectId}/recruitment-threshold`).then((res) => responseHandler<RecruitmentThreshold>(res)),

  recruitDisciple: (data?: { name?: string; talent?: { rootBone?: number; comprehension?: number; constitution?: number; luck?: number }; loyalty?: number }) =>
    instance.post<ApiResponse<Disciple>>('/sect/recruit', data).then((res) => responseHandler<Disciple>(res)),

  recruitRandom: () =>
    instance.post<ApiResponse<Disciple>>('/sect/recruit-random').then((res) => responseHandler<Disciple>(res)),

  kickMember: (discipleId: string) =>
    instance.post<ApiResponse<void>>(`/sect/kick/${discipleId}`).then(() => undefined),

  changeRole: (data: { memberId: string; newRole: string }) =>
    instance.post<ApiResponse<void>>('/sect/change-role', data).then(() => undefined),

  getSectDisciples: (sectId: string, params?: { page?: number; pageSize?: number; sortBy?: string; sortOrder?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Disciple>>>(`/sect/${sectId}/disciples`, { params })
      .then((res) => responseHandler<PaginatedResponse<Disciple>>(res)),
};

export const discipleApi = {
  getDisciple: (discipleId: string) =>
    instance.get<ApiResponse<Disciple>>(`/sect/disciples/${discipleId}`).then((res) => responseHandler<Disciple>(res)),

  getDisciples: (sectId: string, params?: { page?: number; pageSize?: number; sortBy?: string; sortOrder?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Disciple>>>(`/sect/${sectId}/disciples`, { params })
      .then((res) => responseHandler<PaginatedResponse<Disciple>>(res)),

  getDiscipleSkills: (discipleId: string) =>
    instance.get<ApiResponse<DiscipleSkill[]>>(`/cultivation/disciples/${discipleId}/skills`).then((res) => responseHandler<DiscipleSkill[]>(res)),

  getDiscipleStats: (discipleId: string) =>
    instance.get<ApiResponse<CombatStats>>(`/cultivation/disciples/${discipleId}/stats`).then((res) => responseHandler<CombatStats>(res)),

  getDisciplePower: (discipleId: string) =>
    instance.get<ApiResponse<{ power: number }>>(`/cultivation/disciples/${discipleId}/power`).then((res) => responseHandler<{ power: number }>(res)),
};

export const buildingApi = {
  getMyBuildings: () =>
    instance.get<ApiResponse<Building[]>>('/cultivation/buildings').then((res) => responseHandler<Building[]>(res)),

  getBuilding: (buildingId: string) =>
    instance.get<ApiResponse<Building>>(`/cultivation/buildings/${buildingId}`).then((res) => responseHandler<Building>(res)),

  contribute: (buildingId: string, data: { silver: number; materials?: { ironOre?: number; wood?: number; silk?: number } }) =>
    instance
      .post<ApiResponse<BuildingContribution>>(`/cultivation/buildings/${buildingId}/contribute`, data)
      .then((res) => responseHandler<BuildingContribution>(res)),

  upgrade: (buildingId: string) =>
    instance.post<ApiResponse<Building>>(`/cultivation/buildings/${buildingId}/upgrade`).then((res) => responseHandler<Building>(res)),

  getUpgradeCost: (buildingId: string) =>
    instance.get<ApiResponse<BuildingUpgradeCost>>(`/cultivation/buildings/${buildingId}/cost`).then((res) => responseHandler<BuildingUpgradeCost>(res)),

  getContributionHistory: (buildingId: string, params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<BuildingContribution>>>(`/cultivation/buildings/${buildingId}/contributions`, { params })
      .then((res) => responseHandler<PaginatedResponse<BuildingContribution>>(res)),

  getTopContributors: (buildingId: string) =>
    instance
      .get<ApiResponse<BuildingContribution[]>>(`/cultivation/buildings/${buildingId}/top-contributors`)
      .then((res) => responseHandler<BuildingContribution[]>(res)),

  getBuildingEffect: (buildingType: string) =>
    instance.get<ApiResponse<{ effect: string; level: number }>>(`/cultivation/${buildingType}/effect`).then((res) => responseHandler<{ effect: string; level: number }>(res)),
};

export const cultivationApi = {
  createSkill: (data: { name: string; type: string; rarity: string; description?: string; basePower: number; requiredExp?: number }) =>
    instance.post<ApiResponse<Skill>>('/cultivation/skills/create', data).then((res) => responseHandler<Skill>(res)),

  getSkills: (params?: { type?: string }) =>
    instance.get<ApiResponse<Skill[]>>('/cultivation/skills', { params }).then((res) => responseHandler<Skill[]>(res)),

  learnSkill: (discipleId: string, skillId: string) =>
    instance
      .post<ApiResponse<DiscipleSkill>>(`/cultivation/disciples/${discipleId}/skills/${skillId}/learn`)
      .then((res) => responseHandler<DiscipleSkill>(res)),

  cultivate: (discipleId: string, data: { skillId: string; masterId?: string }) =>
    instance
      .post<ApiResponse<CultivationResult>>(`/cultivation/disciples/${discipleId}/cultivate`, data)
      .then((res) => responseHandler<CultivationResult>(res)),

  completeCultivation: (discipleId: string, data: { skillId: string }) =>
    instance
      .post<ApiResponse<CultivationResult>>(`/cultivation/disciples/${discipleId}/cultivate/complete`, data)
      .then((res) => responseHandler<CultivationResult>(res)),

  practice: (discipleId: string, data: { skillId: string }) =>
    instance
      .post<ApiResponse<{ mastery: number; exp: number }>>(`/cultivation/disciples/${discipleId}/practice`, data)
      .then((res) => responseHandler<{ mastery: number; exp: number }>(res)),
};

export const taskApi = {
  publish: (data: PublishTaskRequest) =>
    instance.post<ApiResponse<Task>>('/tasks/publish', data).then((res) => responseHandler<Task>(res)),

  accept: (taskId: string, discipleId: string) =>
    instance.post<ApiResponse<Task>>(`/tasks/${taskId}/accept`, { discipleId }).then((res) => responseHandler<Task>(res)),

  getTasks: (params?: { page?: number; pageSize?: number; type?: string; status?: string; difficulty?: number; sortBy?: string; sortOrder?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Task>>>('/tasks', { params })
      .then((res) => responseHandler<PaginatedResponse<Task>>(res)),

  getMyTasks: (params?: { page?: number; pageSize?: number; status?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Task>>>('/tasks/my', { params })
      .then((res) => responseHandler<PaginatedResponse<Task>>(res)),

  getSectTasks: (params?: { page?: number; pageSize?: number; status?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Task>>>('/tasks/sect', { params })
      .then((res) => responseHandler<PaginatedResponse<Task>>(res)),

  getTask: (taskId: string) =>
    instance.get<ApiResponse<Task>>(`/tasks/${taskId}`).then((res) => responseHandler<Task>(res)),

  updateProgress: (taskId: string, data: { newPosition: { x: number; y: number }; progress: number }) =>
    instance.post<ApiResponse<void>>(`/tasks/${taskId}/progress`, data).then(() => undefined),

  complete: (taskId: string) =>
    instance.post<ApiResponse<Task>>(`/tasks/${taskId}/complete`).then((res) => responseHandler<Task>(res)),

  cancel: (taskId: string) =>
    instance.post<ApiResponse<void>>(`/tasks/${taskId}/cancel`).then(() => undefined),
};

export const warApi = {
  declare: (defenderSectId: string) =>
    instance.post<ApiResponse<War>>('/wars/declare', { defenderSectId }).then((res) => responseHandler<War>(res)),

  accept: (warId: string, representatives: string[]) =>
    instance.post<ApiResponse<War>>(`/wars/${warId}/accept`, { representatives }).then((res) => responseHandler<War>(res)),

  start: (warId: string) =>
    instance.post<ApiResponse<War>>(`/wars/${warId}/start`).then((res) => responseHandler<War>(res)),

  getActiveWars: () =>
    instance.get<ApiResponse<War[]>>('/wars/active').then((res) => responseHandler<War[]>(res)),

  getSectWars: (sectId: string, params?: { page?: number; pageSize?: number; status?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<War>>>(`/wars/sect/${sectId}`, { params })
      .then((res) => responseHandler<PaginatedResponse<War>>(res)),

  getWar: (warId: string) =>
    instance.get<ApiResponse<War>>(`/wars/${warId}`).then((res) => responseHandler<War>(res)),

  getReport: (warId: string) =>
    instance.get<ApiResponse<WarReport>>(`/wars/${warId}/report`).then((res) => responseHandler<WarReport>(res)),

  sendInvitation: (data: { targetSectId: string; message?: string }) =>
    instance.post<ApiResponse<void>>('/wars/invite', data).then(() => undefined),
};

export const tradeApi = {
  listItem: (data: ListItemRequest) =>
    instance.post<ApiResponse<Trade>>('/trade/list', data).then((res) => responseHandler<Trade>(res)),

  buyItem: (tradeId: string) =>
    instance.post<ApiResponse<Trade>>('/trade/buy', { tradeId }).then((res) => responseHandler<Trade>(res)),

  cancelItem: (tradeId: string) =>
    instance.post<ApiResponse<void>>(`/trade/${tradeId}/cancel`).then(() => undefined),

  getMarket: (params?: { page?: number; pageSize?: number; itemType?: string; minPrice?: number; maxPrice?: number; sortBy?: string; sortOrder?: string }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Trade>>>('/trade/market', { params })
      .then((res) => responseHandler<PaginatedResponse<Trade>>(res)),

  getMyListings: () =>
    instance.get<ApiResponse<Trade[]>>('/trade/my-listings').then((res) => responseHandler<Trade[]>(res)),

  getMyTrades: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Trade>>>('/trade/history', { params })
      .then((res) => responseHandler<PaginatedResponse<Trade>>(res)),

  getPriceSuggestion: (itemType: string, itemName: string) =>
    instance
      .get<ApiResponse<PriceSuggestion>>('/trade/price-suggestion', { params: { itemType, itemName } })
      .then((res) => responseHandler<PriceSuggestion>(res)),

  getBounties: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<Bounty>>>('/bounties', { params })
      .then((res) => responseHandler<PaginatedResponse<Bounty>>(res)),

  createBounty: (data: { targetId: string; targetName: string; reward: number; reason?: string }) =>
    instance.post<ApiResponse<Bounty>>('/bounties/create', data).then((res) => responseHandler<Bounty>(res)),

  claimBounty: (bountyId: string) =>
    instance.post<ApiResponse<Bounty>>(`/bounties/${bountyId}/claim`).then((res) => responseHandler<Bounty>(res)),
};

export const reportApi = {
  getReports: (sectId: string, params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<WeeklyReport>>>(`/reports/weekly/${sectId}`, { params })
      .then((res) => responseHandler<PaginatedResponse<WeeklyReport>>(res)),

  getReport: (reportId: string) =>
    instance.get<ApiResponse<WeeklyReport>>(`/reports/${reportId}`).then((res) => responseHandler<WeeklyReport>(res)),

  generateReport: (sectId: string) =>
    instance.post<ApiResponse<WeeklyReport>>(`/reports/generate/${sectId}`).then((res) => responseHandler<WeeklyReport>(res)),

  exportPDF: (reportId: string) =>
    instance.get(`/reports/${reportId}/export-pdf`, { responseType: 'blob' }).then((res) => {
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `weekly-report-${reportId}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    }),
};

export const leaderboardApi = {
  getSectReputation: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<LeaderboardEntry>>>('/leaderboards/sect-reputation', { params })
      .then((res) => responseHandler<PaginatedResponse<LeaderboardEntry>>(res)),

  getSectPower: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<LeaderboardEntry>>>('/leaderboards/sect-power', { params })
      .then((res) => responseHandler<PaginatedResponse<LeaderboardEntry>>(res)),

  getDiscipleLevel: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<LeaderboardEntry>>>('/leaderboards/disciple-level', { params })
      .then((res) => responseHandler<PaginatedResponse<LeaderboardEntry>>(res)),

  getWarWinrate: (params?: { page?: number; pageSize?: number }) =>
    instance
      .get<ApiResponse<PaginatedResponse<LeaderboardEntry>>>('/leaderboards/war-winrate', { params })
      .then((res) => responseHandler<PaginatedResponse<LeaderboardEntry>>(res)),

  getMyRank: (type: string) =>
    instance.get<ApiResponse<{ rank: number }>>('/leaderboards/my-rank', { params: { type } }).then((res) => responseHandler<{ rank: number }>(res)),

  getSectDetails: (sectId: string) =>
    instance
      .get<ApiResponse<Sect & { disciples: Disciple[]; buildings: Building[]; skills: Skill[] }>>(`/leaderboards/sect-details/${sectId}`)
      .then((res) => responseHandler<Sect & { disciples: Disciple[]; buildings: Building[]; skills: Skill[] }>(res)),

  refresh: () =>
    instance.post<ApiResponse<void>>('/leaderboards/refresh').then(() => undefined),
};

export default instance;
