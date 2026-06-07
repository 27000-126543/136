import { BuildingType, SkillType, TaskType, TradeType } from './types';

export const BUILDING_NAMES: Record<BuildingType, string> = {
  [BuildingType.TRAINING_ROOM]: '练功房',
  [BuildingType.SUTRA_PAVILION]: '藏经阁',
  [BuildingType.ALCHEMY_LAB]: '炼丹房',
  [BuildingType.ARENA]: '演武场',
};

export const BUILDING_EFFECTS: Record<BuildingType, string> = {
  [BuildingType.TRAINING_ROOM]: '提升武学修炼速度',
  [BuildingType.SUTRA_PAVILION]: '提高功法领悟成功率',
  [BuildingType.ALCHEMY_LAB]: '增加丹药产出和品质',
  [BuildingType.ARENA]: '提升实战经验获取',
};

export const BUILDING_UPGRADE_MULTIPLIER = 1.5;
export const BUILDING_BASE_COST = {
  silver: 1000,
  ironOre: 50,
  wood: 100,
  silk: 20,
};

export const SKILL_NAMES: Record<SkillType, string> = {
  [SkillType.INTERNAL]: '内功',
  [SkillType.FIST]: '拳法',
  [SkillType.SWORD]: '剑法',
};

export const TASK_NAMES: Record<TaskType, string> = {
  [TaskType.ESCORT]: '护送',
  [TaskType.TREASURE]: '寻宝',
  [TaskType.ASSASSINATION]: '刺杀',
};

export const TASK_BASE_REWARD: Record<TaskType, { exp: number; contribution: number; silver: number }> = {
  [TaskType.ESCORT]: { exp: 100, contribution: 50, silver: 200 },
  [TaskType.TREASURE]: { exp: 150, contribution: 80, silver: 500 },
  [TaskType.ASSASSINATION]: { exp: 200, contribution: 100, silver: 300 },
};

export const TRADE_NAMES: Record<TradeType, string> = {
  [TradeType.SKILL_BOOK]: '功法秘籍',
  [TradeType.PILL]: '丹药',
  [TradeType.MATERIAL]: '材料',
};

export const LOYALTY_DECAY_RATE = 0.1;
export const LOYALTY_REWARD_RATE = 0.5;
export const DEFECT_LOYALTY_THRESHOLD = 20;

export const CULTIVATION_BASE_SUCCESS_RATE = 0.6;
export const DEVIATION_HP_LOSS = 0.1;

export const TASK_TIMEOUT_HOURS = 24;
export const WAR_PREPARATION_MINUTES = 30;

export const MAP_SIZE = 1000;
