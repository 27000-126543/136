const SURNAMES = [
  '李', '王', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴',
  '徐', '孙', '马', '朱', '胡', '郭', '何', '高', '林', '罗',
  '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹',
  '彭', '曾', '萧', '田', '董', '袁', '潘', '于', '蒋', '蔡',
  '余', '杜', '叶', '程', '苏', '魏', '吕', '丁', '任', '沈',
  '姚', '卢', '傅', '钟', '姜', '崔', '谭', '廖', '范', '汪',
  '陆', '金', '石', '戴', '贾', '韦', '夏', '邱', '方', '侯',
  '邹', '熊', '孟', '秦', '白', '江', '阎', '薛', '尹', '段',
  '雷', '黎', '史', '龙', '贺', '顾', '毛', '郝', '龚', '邵',
  '万', '钱', '严', '覃', '武', '戚', '柳', '乔', '齐', '欧阳',
];

const FIRST_NAMES = [
  '云飞', '无忌', '寻欢', '吹雪', '留香', '过', '靖', '康',
  '峰', '誉', '虚竹', '语嫣', '龙', '莫愁', '莫愁', '芷若',
  '敏敏', '盈盈', '灵珊', '平之', '冲', '远山', '天行',
  '天霸', '青峰', '明月', '清风', '无痕', '无花', '无缺',
  '铁心', '柔', '刚', '毅', '勇', '智', '慧', '贤',
  '淑', '婉', '婷', '娜', '芳', '萍', '莲', '梅', '兰',
  '竹', '菊', '松', '柏', '风', '云', '雨', '雪', '霜',
  '雷', '电', '虹', '霞', '光', '辉', '耀', '灿', '烂',
  '星辰', '日月', '山河', '天地', '玄', '黄', '宇', '宙',
  '乾', '坤', '震', '巽', '坎', '离', '艮', '兑', '仁',
];

const SKILL_NAMES = {
  internal: [
    '九阳神功', '九阴真经', '易筋经', '北冥神功', '小无相功',
    '八荒六合唯我独尊功', '纯阳无极功', '混元功', '紫霞神功',
    '寒冰真气', '圣火令神功', '神照经', '太玄经', '罗汉伏魔功',
  ],
  fist: [
    '降龙十八掌', '打狗棒法', '般若掌', '大力金刚拳', '须弥山掌',
    '铁砂掌', '朱砂掌', '寒冰绵掌', '七伤拳', '太极拳',
    '黯然销魂掌', '落英神剑掌', '降龙廿八掌', '龙爪手', '鹰爪功',
  ],
  sword: [
    '独孤九剑', '辟邪剑法', '葵花宝典', '太极剑', '玉女心经',
    '两仪剑法', '反两仪刀法', '华山剑法', '昆仑剑法', '恒山剑法',
    '衡山剑法', '嵩山剑法', '泰山剑法', '越女剑法', '连城剑法',
  ],
};

const PILL_NAMES = [
  '九转还魂丹', '小还丹', '大还丹', '黑玉断续膏', '九转金丹',
  '冰魄银针', '玉蜂浆', '逍遥散', '三尸脑神丹', '豹胎易筋丸',
  '百花腹蛇膏', '金创药', '无常丹', '续命八丸', '九花玉露丸',
];

const MATERIAL_NAMES = [
  '千年人参', '百年灵芝', '天山雪莲', '何首乌', '冬虫夏草',
  '龙涎香', '麝香', '熊胆', '虎骨', '鹿茸',
  '玄铁', '寒铁', '紫金', '青铜', '乌金',
  '千年冰蚕', '火蟾蜍', '雪蚕', '冰蚕丝', '天蚕丝',
];

const SECT_NAMES = [
  '少林派', '武当派', '峨眉派', '华山派', '昆仑派',
  '崆峒派', '青城派', '丐帮', '明教', '日月神教',
  '逍遥派', '天山派', '古墓派', '全真教', '武当山',
  '铁血门', '神剑门', '药王谷', '绝情谷', '恶人谷',
];

export const randomInt = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomFloat = (min: number, max: number): number => {
  return Math.random() * (max - min) + min;
};

export const randomName = (): string => {
  const surname = SURNAMES[randomInt(0, SURNAMES.length - 1)];
  const firstName = FIRST_NAMES[randomInt(0, FIRST_NAMES.length - 1)];
  return surname + firstName;
};

export const randomSectName = (): string => {
  return SECT_NAMES[randomInt(0, SECT_NAMES.length - 1)];
};

export const randomSkillName = (type: 'internal' | 'fist' | 'sword'): string => {
  const names = SKILL_NAMES[type];
  return names[randomInt(0, names.length - 1)];
};

export const randomPillName = (): string => {
  return PILL_NAMES[randomInt(0, PILL_NAMES.length - 1)];
};

export const randomMaterialName = (): string => {
  return MATERIAL_NAMES[randomInt(0, MATERIAL_NAMES.length - 1)];
};

export const randomTalent = (): { rootBone: number; comprehension: number; constitution: number; luck: number } => {
  return {
    rootBone: randomInt(20, 100),
    comprehension: randomInt(20, 100),
    constitution: randomInt(20, 100),
    luck: randomInt(20, 100),
  };
};

export const randomPosition = (max: number = 1000): { x: number; y: number } => {
  return {
    x: randomInt(0, max),
    y: randomInt(0, max),
  };
};

export const generateId = (prefix: string): string => {
  return `${prefix}_${Date.now()}_${randomInt(1000, 9999)}`;
};

export const randomRarity = (): 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' => {
  const roll = randomInt(1, 100);
  if (roll <= 50) return 'common';
  if (roll <= 75) return 'uncommon';
  if (roll <= 90) return 'rare';
  if (roll <= 97) return 'epic';
  return 'legendary';
};

export const weightedRandom = <T>(items: { value: T; weight: number }[]): T => {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;

  for (const item of items) {
    random -= item.weight;
    if (random <= 0) return item.value;
  }

  return items[items.length - 1].value;
};
