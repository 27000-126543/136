import dayjs from 'dayjs';
import type {
  Rarity,
  SkillType,
  BuildingType,
  TaskType,
  SectStyle,
  SectPurpose,
} from '@shared/types';

export const formatSilver = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0';
  if (value >= 100000000) {
    return `${(value / 100000000).toFixed(2)}亿`;
  }
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString();
};

export const formatPower = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0';
  if (value >= 100000000) {
    return `${(value / 100000000).toFixed(2)}亿`;
  }
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString();
};

export const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null) return '0';
  return value.toLocaleString();
};

export const formatDateTime = (date: Date | string): string => {
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss');
};

export const formatDate = (date: Date | string): string => {
  return dayjs(date).format('YYYY-MM-DD');
};

export const formatRelativeTime = (date: Date | string): string => {
  const now = dayjs();
  const target = dayjs(date);
  const diff = now.diff(target, 'second');

  if (diff < 60) {
    return '刚刚';
  }
  if (diff < 3600) {
    return `${Math.floor(diff / 60)}分钟前`;
  }
  if (diff < 86400) {
    return `${Math.floor(diff / 3600)}小时前`;
  }
  if (diff < 2592000) {
    return `${Math.floor(diff / 86400)}天前`;
  }
  return formatDate(date);
};

export const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${seconds}秒`;
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}分钟`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}小时`;
  }
  return `${Math.floor(seconds / 86400)}天`;
};

export const getSkillTypeName = (type: SkillType): string => {
  const map: Record<SkillType, string> = {
    internal: '内功',
    fist: '拳法',
    sword: '剑法',
  };
  return map[type] || type;
};

export const getBuildingTypeName = (type: BuildingType): string => {
  const map: Record<BuildingType, string> = {
    training_room: '练功房',
    sutra_pavilion: '藏经阁',
    alchemy_lab: '炼丹房',
    arena: '竞技场',
  };
  return map[type] || type;
};

export const getTaskTypeName = (type: TaskType): string => {
  const map: Record<TaskType, string> = {
    escort: '押镖',
    treasure: '寻宝',
    assassination: '刺杀',
  };
  return map[type] || type;
};

export const getSectStyleName = (style: SectStyle): string => {
  const map: Record<SectStyle, string> = {
    shaolin: '少林',
    wudang: '武当',
    emei: '峨眉',
    huashan: '华山',
    kunlun: '昆仑',
    tangmen: '唐门',
    mingjiao: '明教',
    shaolin_temple: '少林寺',
  };
  return map[style] || style;
};

export const getSectPurposeName = (purpose: SectPurpose): string => {
  const map: Record<SectPurpose, string> = {
    justice: '正道',
    neutral: '中立',
    evil: '邪道',
    medical: '医道',
    merchant: '商道',
  };
  return map[purpose] || purpose;
};

export const getRarityColor = (rarity: Rarity): string => {
  const map: Record<Rarity, string> = {
    common: '#8c8c8c',
    uncommon: '#52c41a',
    rare: '#1890ff',
    epic: '#722ed1',
    legendary: '#fa8c16',
  };
  return map[rarity] || '#000000';
};

export const getRarityName = (rarity: Rarity): string => {
  const map: Record<Rarity, string> = {
    common: '普通',
    uncommon: '优秀',
    rare: '稀有',
    epic: '史诗',
    legendary: '传说',
  };
  return map[rarity] || rarity;
};

export const getRarityBgColor = (rarity: Rarity): string => {
  const map: Record<Rarity, string> = {
    common: '#f5f5f5',
    uncommon: '#f6ffed',
    rare: '#e6f7ff',
    epic: '#f9f0ff',
    legendary: '#fff7e6',
  };
  return map[rarity] || '#ffffff';
};

export const getTaskStatusName = (status: string): string => {
  const map: Record<string, string> = {
    published: '已发布',
    accepted: '已接受',
    in_progress: '进行中',
    completed: '已完成',
    failed: '已失败',
    expired: '已过期',
  };
  return map[status] || status;
};

export const getTaskStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    published: 'blue',
    accepted: 'cyan',
    in_progress: 'processing',
    completed: 'success',
    failed: 'error',
    expired: 'default',
  };
  return map[status] || 'default';
};

export const getWarStatusName = (status: string): string => {
  const map: Record<string, string> = {
    preparing: '准备中',
    fighting: '战斗中',
    finished: '已结束',
  };
  return map[status] || status;
};

export const getWarStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    preparing: 'orange',
    fighting: 'red',
    finished: 'default',
  };
  return map[status] || 'default';
};

export const getTradeStatusName = (status: string): string => {
  const map: Record<string, string> = {
    listed: '上架中',
    sold: '已售出',
    cancelled: '已取消',
  };
  return map[status] || status;
};

export const getTradeTypeName = (type: string): string => {
  const map: Record<string, string> = {
    skill_book: '武功秘籍',
    pill: '丹药',
    material: '材料',
  };
  return map[type] || type;
};

export const getDiscipleStatusName = (status: string): string => {
  const map: Record<string, string> = {
    idle: '空闲',
    cultivating: '修炼中',
    task: '执行任务',
    war: '参战中',
  };
  return map[status] || status;
};

export const getDiscipleStatusColor = (status: string): string => {
  const map: Record<string, string> = {
    idle: 'default',
    cultivating: 'processing',
    task: 'blue',
    war: 'red',
  };
  return map[status] || 'default';
};

export const getRoleName = (role: string): string => {
  const map: Record<string, string> = {
    admin: '管理员',
    leader: '掌门',
    elder: '长老',
    member: '弟子',
  };
  return map[role] || role;
};
