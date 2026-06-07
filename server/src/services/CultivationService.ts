
import {
  Disciple,
  Skill,
  DiscipleSkill,
  Sect,
  Building,
  User,
} from '@/models';
import { Talent, SkillType, Rarity, CombatStats, REDIS_KEYS, BuildingType } from '@shared/types';
import { DEVIATION_HP_LOSS } from '@shared/constants';
import {
  calculateCultivationSuccessRate,
  calculateCombatStats as calcCombatStats,
  calculatePower,
  expToNextLevel,
} from '@/utils/gameLogic';
import { randomInt, randomFloat } from '@/utils/random';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { sequelize } from '@/config/database';

export interface CultivationResult {
  success: boolean;
  deviation: boolean;
  newMove?: string;
  expGained: number;
  masteryGain: number;
  message: string;
}

export interface SkillCreationData {
  name: string;
  type: SkillType;
  rarity?: Rarity;
  level?: number;
  maxLevel?: number;
  description?: string;
  basePower?: number;
  requiredExp?: number;
}

export interface CultivationProgress {
  discipleId: string;
  skillId: string;
  startTime: Date;
  duration: number;
  successRate: number;
}

const cultivationProgressMap = new Map<string, CultivationProgress>();

export class CultivationService {
  static async startCultivation(
    discipleId: string,
    skillId: string,
    masterId?: string
  ): Promise<CultivationProgress> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('弟子已叛逃', 400, 'DISCIPLE_DEFECTED');
    }

    const skill = await Skill.findByPk(skillId);
    if (!skill) {
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    if (skill.sectId && skill.sectId !== disciple.sectId) {
      throw createError('该功法不属于本门派', 403, 'SKILL_NOT_IN_SECT');
    }

    const existingProgress = cultivationProgressMap.get(discipleId);
    if (existingProgress) {
      throw createError('弟子正在修炼中', 400, 'DISCIPLE_CULTIVATING');
    }

    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });

    if (!discipleSkill) {
      throw createError('弟子尚未学习该功法', 400, 'SKILL_NOT_LEARNED');
    }

    if (discipleSkill.level >= skill.maxLevel) {
      throw createError('功法已达最高等级', 400, 'MAX_SKILL_LEVEL_REACHED');
    }

    let master: User | null = null;
    if (masterId) {
      master = await User.findByPk(masterId);
      if (!master) {
        throw createError('师父不存在', 404, 'MASTER_NOT_FOUND');
      }
      if (master.sectId !== disciple.sectId) {
        throw createError('师父不属于本门派', 403, 'MASTER_NOT_IN_SECT');
      }
    }

    const sutraPavilion = await Building.findOne({
      where: { sectId: disciple.sectId, type: BuildingType.SUTRA_PAVILION },
    });

    const buildingBonus = sutraPavilion ? sutraPavilion.level * 0.02 : 0;

    const masterLevel = master?.level || 1;
    const successRate = this.calculateSuccessRate(
      disciple.talent,
      skill,
      masterLevel,
      buildingBonus
    );

    const duration = Math.max(
      30000,
      300000 - disciple.talent.comprehension * 1000 - (sutraPavilion?.level || 0) * 10000
    );

    const progress: CultivationProgress = {
      discipleId,
      skillId,
      startTime: new Date(),
      duration,
      successRate,
    };

    cultivationProgressMap.set(discipleId, progress);

    return progress;
  }

  static calculateSuccessRate(
    discipleTalent: Talent,
    skill: Skill,
    masterLevel: number = 1,
    buildingBonus: number = 0
  ): number {
    return calculateCultivationSuccessRate(
      discipleTalent,
      masterLevel,
      skill.level,
      buildingBonus
    );
  }

  static async completeCultivation(
    discipleId: string,
    skillId: string
  ): Promise<CultivationResult> {
    const progress = cultivationProgressMap.get(discipleId);
    if (!progress || progress.skillId !== skillId) {
      throw createError('没有进行中的修炼', 400, 'NO_CULTIVATION_IN_PROGRESS');
    }

    const now = new Date();
    const elapsed = now.getTime() - progress.startTime.getTime();
    if (elapsed < progress.duration) {
      const remaining = Math.ceil((progress.duration - elapsed) / 1000);
      throw createError(`修炼尚未完成，还需 ${remaining} 秒`, 400, 'CULTIVATION_INCOMPLETE');
    }

    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      cultivationProgressMap.delete(discipleId);
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    const skill = await Skill.findByPk(skillId);
    if (!skill) {
      cultivationProgressMap.delete(discipleId);
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    const roll = randomFloat(0, 1);
    const success = roll <= progress.successRate;

    cultivationProgressMap.delete(discipleId);

    let result: CultivationResult;

    if (success) {
      const newMove = this.generateNewMove(skill.type, skill.rarity);
      result = await this.handleSuccess(discipleId, skillId, newMove);
    } else {
      result = await this.handleFailure(discipleId, skillId);
    }

    await this.updateDisciplePower(discipleId);

    return result;
  }

  static async handleSuccess(
    discipleId: string,
    skillId: string,
    newMove?: string
  ): Promise<CultivationResult> {
    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });

    if (!discipleSkill) {
      throw createError('弟子尚未学习该功法', 404, 'DISCIPLE_SKILL_NOT_FOUND');
    }

    const expGained = randomInt(50, 150);
    const masteryGain = randomInt(1, 5);

    const newExp = discipleSkill.exp + expGained;
    const newMastery = Math.min(100, discipleSkill.mastery + masteryGain);

    await discipleSkill.update({
      exp: newExp,
      mastery: newMastery,
      lastPracticedAt: new Date(),
    });

    await this.checkSkillUpgrade(discipleId, skillId);

    return {
      success: true,
      deviation: false,
      newMove,
      expGained,
      masteryGain,
      message: newMove
        ? `修炼成功！领悟新招式「${newMove}」，获得 ${expGained} 经验，熟练度 +${masteryGain}`
        : `修炼成功！获得 ${expGained} 经验，熟练度 +${masteryGain}`,
    };
  }

  static async handleFailure(
    discipleId: string,
    skillId: string
  ): Promise<CultivationResult> {
    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });

    if (!discipleSkill) {
      throw createError('弟子尚未学习该功法', 404, 'DISCIPLE_SKILL_NOT_FOUND');
    }

    const deviationRoll = randomFloat(0, 1);
    const deviation = deviationRoll <= 0.3;

    const expGained = randomInt(10, 30);
    const masteryGain = randomInt(0, 2);

    const newExp = discipleSkill.exp + expGained;
    const newMastery = Math.max(0, discipleSkill.mastery + masteryGain - (deviation ? 5 : 0));

    await discipleSkill.update({
      exp: newExp,
      mastery: newMastery,
      lastPracticedAt: new Date(),
    });

    let message = `修炼失败，获得 ${expGained} 经验，熟练度 +${masteryGain}`;

    if (deviation) {
      await this.handleDeviation(discipleId);
      message += '，走火入魔！气血上限降低10%';
    }

    return {
      success: false,
      deviation,
      expGained,
      masteryGain,
      message,
    };
  }

  static async handleDeviation(discipleId: string): Promise<void> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    const stats = await this.calculateCombatStats(discipleId);
    const hpLoss = Math.floor(stats.maxHp * DEVIATION_HP_LOSS);

    const currentHpKey = `disciple:${discipleId}:current_hp`;
    const currentHpStr = await redis.get(currentHpKey);
    const currentHp = currentHpStr ? parseInt(currentHpStr, 10) : stats.maxHp;
    const newHp = Math.max(1, currentHp - hpLoss);

    await redis.set(currentHpKey, newHp.toString(), 86400);

    await disciple.save();
  }

  static async getAvailableSkills(
    sectId: string,
    skillType?: SkillType
  ): Promise<Skill[]> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const where: Record<string, unknown> = {
      sectId,
    };

    if (skillType) {
      where.type = skillType;
    }

    const skills = await Skill.findAll({
      where,
      order: [
        ['rarity', 'DESC'],
        ['level', 'ASC'],
      ],
    });

    return skills;
  }

  static async createSkill(
    sectId: string,
    creatorId: string,
    skillData: SkillCreationData
  ): Promise<Skill> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const creator = await User.findByPk(creatorId);
    if (!creator) {
      throw createError('创建者不存在', 404, 'CREATOR_NOT_FOUND');
    }

    if (creator.sectId !== sectId) {
      throw createError('创建者不属于本门派', 403, 'CREATOR_NOT_IN_SECT');
    }

    if (!skillData.name || skillData.name.trim().length < 2) {
      throw createError('功法名称不能为空且至少2个字符', 400, 'INVALID_SKILL_NAME');
    }

    if (!skillData.type) {
      throw createError('功法类型不能为空', 400, 'MISSING_SKILL_TYPE');
    }

    const existingSkill = await Skill.findOne({
      where: { sectId, name: skillData.name.trim() },
    });

    if (existingSkill) {
      throw createError('该功法名称已存在', 400, 'SKILL_NAME_EXISTS');
    }

    const skill = await Skill.create({
      name: skillData.name.trim(),
      type: skillData.type,
      rarity: skillData.rarity || Rarity.COMMON,
      level: skillData.level || 1,
      maxLevel: skillData.maxLevel || 10,
      description: skillData.description,
      basePower: skillData.basePower || 10,
      requiredExp: skillData.requiredExp || 100,
      sectId,
      creatorId,
    });

    return skill;
  }

  static async learnSkill(discipleId: string, skillId: string): Promise<DiscipleSkill> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('弟子已叛逃', 400, 'DISCIPLE_DEFECTED');
    }

    const skill = await Skill.findByPk(skillId);
    if (!skill) {
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    if (skill.sectId && skill.sectId !== disciple.sectId) {
      throw createError('该功法不属于本门派', 403, 'SKILL_NOT_IN_SECT');
    }

    const existingSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });

    if (existingSkill) {
      throw createError('弟子已学习该功法', 400, 'SKILL_ALREADY_LEARNED');
    }

    const discipleSkills = await DiscipleSkill.count({ where: { discipleId } });
    if (discipleSkills >= 10) {
      throw createError('弟子最多学习10个功法', 400, 'MAX_SKILLS_REACHED');
    }

    const discipleSkill = await DiscipleSkill.create({
      discipleId,
      skillId,
      level: 1,
      exp: 0,
      mastery: 0,
    });

    await this.updateDisciplePower(discipleId);

    return discipleSkill;
  }

  static async practiceSkill(
    discipleId: string,
    skillId: string
  ): Promise<{ discipleSkill: DiscipleSkill; expGained: number; masteryGain: number }> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('弟子已叛逃', 400, 'DISCIPLE_DEFECTED');
    }

    const skill = await Skill.findByPk(skillId);
    if (!skill) {
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });

    if (!discipleSkill) {
      throw createError('弟子尚未学习该功法', 404, 'DISCIPLE_SKILL_NOT_FOUND');
    }

    if (discipleSkill.level >= skill.maxLevel) {
      throw createError('功法已达最高等级', 400, 'MAX_SKILL_LEVEL_REACHED');
    }

    const progress = cultivationProgressMap.get(discipleId);
    if (progress) {
      throw createError('弟子正在修炼中', 400, 'DISCIPLE_CULTIVATING');
    }

    const arena = await Building.findOne({
      where: { sectId: disciple.sectId, type: BuildingType.ARENA },
    });

    const arenaBonus = arena ? 1 + arena.level * 0.05 : 1;

    const baseExp = randomInt(20, 50);
    const baseMastery = randomInt(1, 3);

    const expGained = Math.floor(baseExp * arenaBonus * (disciple.talent.comprehension / 50));
    const masteryGain = Math.floor(baseMastery * arenaBonus);

    const newExp = discipleSkill.exp + expGained;
    const newMastery = Math.min(100, discipleSkill.mastery + masteryGain);

    const updatedSkill = await discipleSkill.update({
      exp: newExp,
      mastery: newMastery,
      lastPracticedAt: new Date(),
    });

    await this.checkSkillUpgrade(discipleId, skillId);
    await this.updateDisciplePower(discipleId);

    return {
      discipleSkill: updatedSkill,
      expGained,
      masteryGain,
    };
  }

  static async upgradeSkill(
    discipleId: string,
    skillId: string
  ): Promise<DiscipleSkill> {
    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
      include: [{ model: Skill, as: 'skill' }],
    });

    if (!discipleSkill) {
      throw createError('弟子尚未学习该功法', 404, 'DISCIPLE_SKILL_NOT_FOUND');
    }

    const skill = discipleSkill.skill;
    if (!skill) {
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    if (discipleSkill.level >= skill.maxLevel) {
      throw createError('功法已达最高等级', 400, 'MAX_SKILL_LEVEL_REACHED');
    }

    const requiredExp = expToNextLevel(discipleSkill.level);
    if (discipleSkill.exp < requiredExp) {
      throw createError(
        `经验不足，升级需要 ${requiredExp} 经验，当前 ${discipleSkill.exp}`,
        400,
        'INSUFFICIENT_EXP'
      );
    }

    if (discipleSkill.mastery < 80) {
      throw createError('熟练度需要达到80才能升级', 400, 'INSUFFICIENT_MASTERY');
    }

    const updatedSkill = await discipleSkill.update({
      level: discipleSkill.level + 1,
      exp: discipleSkill.exp - requiredExp,
      mastery: Math.max(0, discipleSkill.mastery - 50),
    });

    await this.updateDisciplePower(discipleId);

    return updatedSkill;
  }

  static async calculateCombatStats(discipleId: string): Promise<CombatStats> {
    const cacheKey = `disciple:${discipleId}:stats`;
    const cachedStats = await redis.get(cacheKey);

    if (cachedStats) {
      return JSON.parse(cachedStats) as CombatStats;
    }

    const disciple = await Disciple.findByPk(discipleId, {
      include: [
        {
          model: DiscipleSkill,
          as: 'skills',
          include: [{ model: Skill, as: 'skill' }],
        },
        {
          model: Sect,
          as: 'sect',
          include: [{ model: Building, as: 'buildings' }],
        },
      ],
    });

    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    const skills = disciple.skills || [];
    const buildings = disciple.sect?.buildings || [];

    const stats = calcCombatStats(disciple.level, disciple.talent, skills, buildings);

    await redis.set(cacheKey, JSON.stringify(stats), 3600);

    return stats;
  }

  static async updateDisciplePower(discipleId: string): Promise<number> {
    const stats = await this.calculateCombatStats(discipleId);
    const power = calculatePower(stats);

    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    await disciple.update({ power });

    await redis.zadd(REDIS_KEYS.LEADERBOARD('power'), power, discipleId);
    if (disciple.sectId) {
      await redis.zadd(
        REDIS_KEYS.LEADERBOARD(`sect:${disciple.sectId}:power`),
        power,
        discipleId
      );

      const sect = await Sect.findByPk(disciple.sectId);
      if (sect) {
        const disciples = await Disciple.findAll({
          where: { sectId: disciple.sectId },
          attributes: ['power'],
        });
        const totalPower = disciples.reduce((sum, d) => sum + d.power, 0);
        await sect.update({ totalPower });
        await redis.zadd(REDIS_KEYS.LEADERBOARD('sect_power'), totalPower, disciple.sectId);
      }
    }

    return power;
  }

  private static async checkSkillUpgrade(
    discipleId: string,
    skillId: string
  ): Promise<boolean> {
    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
      include: [{ model: Skill, as: 'skill' }],
    });

    if (!discipleSkill || !discipleSkill.skill) {
      return false;
    }

    const requiredExp = expToNextLevel(discipleSkill.level);
    if (
      discipleSkill.exp >= requiredExp &&
      discipleSkill.mastery >= 80 &&
      discipleSkill.level < discipleSkill.skill.maxLevel
    ) {
      await discipleSkill.update({
        level: discipleSkill.level + 1,
        exp: discipleSkill.exp - requiredExp,
        mastery: Math.max(0, discipleSkill.mastery - 50),
      });
      return true;
    }

    return false;
  }

  private static generateNewMove(skillType: SkillType, rarity: Rarity): string | undefined {
    const moveChance: Record<Rarity, number> = {
      [Rarity.COMMON]: 0.1,
      [Rarity.UNCOMMON]: 0.2,
      [Rarity.RARE]: 0.35,
      [Rarity.EPIC]: 0.5,
      [Rarity.LEGENDARY]: 0.7,
    };

    if (randomFloat(0, 1) > moveChance[rarity]) {
      return undefined;
    }

    const movesByType: Record<SkillType, string[]> = {
      [SkillType.INTERNAL]: [
        '气沉丹田', '周天运转', '内力护体', '真气外放', '以气驭剑',
        '金刚不坏', '九阳护体', '寒冰真气', '混元一气', '无相神功',
      ],
      [SkillType.FIST]: [
        '双龙出海', '黑虎掏心', '白鹤亮翅', '毒蛇吐信', '猛虎下山',
        '降龙有悔', '见龙在田', '亢龙有悔', '潜龙勿用', '神龙摆尾',
      ],
      [SkillType.SWORD]: [
        '仙人指路', '剑走龙蛇', '白虹贯日', '天外飞仙', '一剑西来',
        '万剑归宗', '独孤九剑', '辟邪剑法', '太极剑式', '越女剑法',
      ],
    };

    const moves = movesByType[skillType];
    return moves[randomInt(0, moves.length - 1)];
  }
}

export default CultivationService;
