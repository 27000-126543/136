export enum SectStyle {
  SHAOLIN = 'shaolin',
  WUDANG = 'wudang',
  EMEI = 'emei',
  HUA_SHAN = 'huashan',
  KUNLUN = 'kunlun',
  TANG_MEN = 'tangmen',
  MING_JIAO = 'mingjiao',
  SHAOLIN_TEMPLE = 'shaolin_temple',
}

export enum SectPurpose {
  JUSTICE = 'justice',
  NEUTRAL = 'neutral',
  EVIL = 'evil',
  MEDICAL = 'medical',
  MERCHANT = 'merchant',
}

export enum BuildingType {
  TRAINING_ROOM = 'training_room',
  SUTRA_PAVILION = 'sutra_pavilion',
  ALCHEMY_LAB = 'alchemy_lab',
  ARENA = 'arena',
}

export enum SkillType {
  INTERNAL = 'internal',
  FIST = 'fist',
  SWORD = 'sword',
}

export enum TaskType {
  ESCORT = 'escort',
  TREASURE = 'treasure',
  ASSASSINATION = 'assassination',
}

export enum TaskStatus {
  PUBLISHED = 'published',
  ACCEPTED = 'accepted',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  EXPIRED = 'expired',
}

export enum TradeType {
  SKILL_BOOK = 'skill_book',
  PILL = 'pill',
  MATERIAL = 'material',
}

export enum WarStatus {
  PREPARING = 'preparing',
  FIGHTING = 'fighting',
  FINISHED = 'finished',
}

export enum Rarity {
  COMMON = 'common',
  UNCOMMON = 'uncommon',
  RARE = 'rare',
  EPIC = 'epic',
  LEGENDARY = 'legendary',
}

export interface Talent {
  rootBone: number;
  comprehension: number;
  constitution: number;
  luck: number;
}

export interface Position {
  x: number;
  y: number;
}

export interface CombatStats {
  attack: number;
  defense: number;
  hp: number;
  maxHp: number;
  speed: number;
  critical: number;
}

export interface PowerRadar {
  attack: number;
  defense: number;
  internal: number;
  sword: number;
  fist: number;
  speed: number;
}

export interface PriceSuggestion {
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  medianPrice: number;
  recentSales: number;
}

export interface WarParticipant {
  discipleId: string;
  discipleName: string;
  kills: number;
  deaths: number;
  damageDealt: number;
  damageTaken: number;
  survived: boolean;
}

export interface WarReport {
  warId: string;
  attackerSectId: string;
  defenderSectId: string;
  attackerName: string;
  defenderName: string;
  winner: 'attacker' | 'defender' | 'draw';
  attackerScore: number;
  defenderScore: number;
  attackerAdvantage: number;
  defenderAdvantage: number;
  participants: {
    attacker: WarParticipant[];
    defender: WarParticipant[];
  };
  totalKills: number;
  totalDeaths: number;
  startTime: Date;
  endTime: Date;
  duration: number;
}

export interface WeeklyReportData {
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
}

export interface RedisKeys {
  ONLINE_USERS: 'online:users';
  SECT_MEMBERS: (sectId: string) => string;
  TASK_PROGRESS: (taskId: string) => string;
  WAR_ROOM: (warId: string) => string;
  LEADERBOARD: (type: string) => string;
  PRICE_HISTORY: (itemId: string) => string;
  USER_SESSION: (userId: string) => string;
}

export const REDIS_KEYS: RedisKeys = {
  ONLINE_USERS: 'online:users',
  SECT_MEMBERS: (sectId: string) => `sect:${sectId}:members`,
  TASK_PROGRESS: (taskId: string) => `task:${taskId}:progress`,
  WAR_ROOM: (warId: string) => `war:${warId}:room`,
  LEADERBOARD: (type: string) => `leaderboard:${type}`,
  PRICE_HISTORY: (itemId: string) => `trade:price:history:${itemId}`,
  USER_SESSION: (userId: string) => `user:session:${userId}`,
};
