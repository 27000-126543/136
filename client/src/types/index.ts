import type {
  SectStyle,
  SectPurpose,
  BuildingType,
  SkillType,
  TaskType,
  TaskStatus,
  TradeType,
  WarStatus,
  Rarity,
  Talent,
  CombatStats,
  PowerRadar,
  PriceSuggestion,
  WarReport as SharedWarReport,
  WeeklyReportData,
  Position,
} from '@shared/types';

export interface ApiResponse<T = unknown> {
  data?: T;
  message?: string;
  error?: string;
  code?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface User {
  id: string;
  username: string;
  email?: string;
  nickname: string;
  avatar?: string;
  sectId?: string;
  role: 'master' | 'elder' | 'disciple';
  silver: number;
  level: number;
  exp: number;
  isOnline: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Sect {
  id: string;
  name: string;
  description?: string;
  purpose: SectPurpose;
  style: SectStyle;
  reputation: number;
  totalPower: number;
  memberCount: number;
  masterId: string;
  masterName?: string;
  maxMembers: number;
  recruitmentThreshold: number;
  level: number;
  createdAt: Date;
  updatedAt: Date;
  members?: User[];
  disciples?: Disciple[];
  buildings?: Building[];
  skills?: Skill[];
}

export interface Disciple {
  id: string;
  name: string;
  sectId: string;
  userId?: string;
  level: number;
  exp: number;
  talent: Talent;
  loyalty: number;
  power: number;
  position: Position;
  isDefected: boolean;
  defectedAt?: Date;
  leakedSkills: string[];
  masterId: string;
  masterName?: string;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  skills?: DiscipleSkill[];
  stats?: CombatStats;
}

export interface Building {
  id: string;
  sectId: string;
  type: BuildingType;
  level: number;
  totalContribution: number;
  upgradeProgress: number;
  lastUpgradeAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  name?: string;
  effect?: string;
  upgradeCost?: BuildingUpgradeCost;
  isUpgrading?: boolean;
}

export interface BuildingUpgradeCost {
  silver: number;
  ironOre: number;
  wood: number;
  silk: number;
}

export interface BuildingContribution {
  id: string;
  buildingId: string;
  discipleId: string;
  discipleName?: string;
  silver: number;
  materials: {
    ironOre?: number;
    wood?: number;
    silk?: number;
  };
  contributedAt: Date;
}

export interface Skill {
  id: string;
  name: string;
  type: SkillType;
  rarity: Rarity;
  level: number;
  maxLevel: number;
  description?: string;
  basePower: number;
  requiredExp: number;
  sectId?: string;
  creatorId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DiscipleSkill {
  id: string;
  discipleId: string;
  skillId: string;
  level: number;
  exp: number;
  mastery: number;
  lastPracticedAt?: Date;
  skill?: Skill;
}

export interface CultivationResult {
  success: boolean;
  message: string;
  newLevel?: number;
  newMastery?: number;
  deviation?: boolean;
  hpLost?: number;
  newMove?: string;
}

export interface RecruitmentThreshold {
  minTalent: number;
  minLoyalty: number;
  minLevel: number;
}

export interface Task {
  id: string;
  sectId: string;
  publisherId: string;
  publisherName?: string;
  type: TaskType;
  title: string;
  description?: string;
  difficulty: number;
  reward: {
    exp: number;
    contribution: number;
    silver: number;
  };
  startPosition: Position;
  targetPosition: Position;
  status: TaskStatus;
  acceptedBy?: string;
  acceptedByName?: string;
  completedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  progress?: number;
  currentPosition?: Position;
}

export interface War {
  id: string;
  attackerSectId: string;
  defenderSectId: string;
  attackerName?: string;
  defenderName?: string;
  attackerPower: number;
  defenderPower: number;
  attackerAdvantage: number;
  defenderAdvantage: number;
  status: WarStatus;
  startTime?: Date;
  endTime?: Date;
  winner?: 'attacker' | 'defender' | 'draw';
  attackerScore?: number;
  defenderScore?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Trade {
  id: string;
  sellerId: string;
  sellerName?: string;
  buyerId?: string;
  buyerName?: string;
  itemType: TradeType;
  itemId: string;
  itemName: string;
  price: number;
  quantity: number;
  status: 'listed' | 'sold' | 'cancelled';
  listedAt: Date;
  soldAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Bounty {
  id: string;
  targetId: string;
  targetName: string;
  issuerId: string;
  issuerName?: string;
  reward: number;
  reason?: string;
  status: 'active' | 'completed' | 'expired';
  createdAt: Date;
  expiresAt: Date;
}

export interface WeeklyReport {
  id: string;
  sectId: string;
  weekStart: Date;
  weekEnd: Date;
  discipleGrowth: {
    date: string;
    count: number;
  }[];
  buildingContribution: {
    type: BuildingType;
    level: number;
    totalContribution: number;
    topContributors: {
      discipleId: string;
      discipleName: string;
      amount: number;
    }[];
  }[];
  taskRevenue: {
    date: string;
    exp: number;
    contribution: number;
    silver: number;
  }[];
  powerRadar: PowerRadar;
  summary: string;
  createdAt: Date;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  score: number;
  level?: number;
  power?: number;
  reputation?: number;
  winRate?: number;
  sectId?: string;
  sectName?: string;
  disciples?: Disciple[];
  buildings?: Building[];
  skills?: Skill[];
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'system' | 'trade' | 'war';
  relatedId?: string;
  createdAt: Date;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  nickname: string;
}

export interface CreateSectRequest {
  name: string;
  description?: string;
  style: SectStyle;
  purpose: SectPurpose;
}

export interface PublishTaskRequest {
  type: TaskType;
  title: string;
  description?: string;
  difficulty: number;
  reward: {
    exp: number;
    contribution: number;
    silver: number;
  };
  startPosition: Position;
  targetPosition: Position;
}

export interface ListItemRequest {
  itemType: TradeType;
  itemId: string;
  itemName: string;
  price: number;
  quantity?: number;
}

export type WarReport = SharedWarReport;

export type {
  SectStyle,
  SectPurpose,
  BuildingType,
  SkillType,
  TaskType,
  TaskStatus,
  TradeType,
  WarStatus,
  Rarity,
  Talent,
  CombatStats,
  PowerRadar,
  PriceSuggestion,
  WeeklyReportData,
  Position,
};

export interface SocketEvent {
  'task:progress': { taskId: string; progress: number; position: Position };
  'war:update': { warId: string; attackerScore: number; defenderScore: number; action: string };
  'announcement:new': Announcement;
  'sect:update': Sect;
  'trade:new': Trade;
  'user:online': { userId: string; username: string };
  'user:offline': { userId: string };
}
