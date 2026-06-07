import { Op, Transaction, FindOptions } from 'sequelize';
import { Disciple, Skill, DiscipleSkill, User, Sect, UserRole, Building } from '@/models';
import type {
  DiscipleCreationAttributes,
  DiscipleAttributes,
  DiscipleSkillAttributes,
  BuildingAttributes,
} from '@/models';
import { createError } from '@/middleware/errorHandler';
import { logger } from '@/config/logger';
import { redis } from '@/config/redis';
import { sequelize } from '@/config/database';
import {
  calculateCombatStats,
  calculatePower as calcPower,
} from '@/utils/gameLogic';
import {
  randomName,
  randomTalent,
  randomInt,
  randomPosition,
} from '@/utils/random';
import { eventEmitter, DiscipleEvents, SectEvents } from '@/utils/eventEmitter';
import { REDIS_KEYS, Talent, Position } from '@shared/types';
import { SectService } from './SectService';

export class DiscipleService {
  private static readonly DEFECTION_LOYALTY_THRESHOLD = 20;
  private static readonly MAX_LOYALTY = 100;
  private static readonly MIN_LOYALTY = 0;

  static async createDisciple(
    sectId: string,
    userId?: string,
    initialData?: Partial<DiscipleCreationAttributes>
  ): Promise<Disciple> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (userId) {
      const user = await User.findByPk(userId);
      if (!user) {
        throw createError('用户不存在', 404, 'USER_NOT_FOUND');
      }

      const existingDisciple = await Disciple.findOne({
        where: { userId, isDefected: false },
      });
      if (existingDisciple) {
        throw createError('该用户已有弟子身份', 400, 'DISCIPLE_EXISTS');
      }
    }

    const transaction = await sequelize.transaction();

    try {
      const talent: Talent = initialData?.talent || randomTalent();
      const position: Position = initialData?.position || randomPosition();
      const name = initialData?.name || randomName();

      const level = initialData?.level || 1;
      const exp = initialData?.exp || 0;
      const loyalty = initialData?.loyalty ?? 50;
      const masterId = initialData?.masterId || sect.masterId;

      const tempDisciple = {
        level,
        talent,
        skills: [],
        buildings: [],
      };

      const stats = calculateCombatStats(
        tempDisciple.level,
        tempDisciple.talent,
        [],
        []
      );
      const power = calcPower(stats);

      const disciple = await Disciple.create(
        {
          name,
          sectId,
          userId,
          level,
          exp,
          talent,
          loyalty,
          power,
          position,
          isDefected: false,
          leakedSkills: [],
          masterId,
          joinedAt: initialData?.joinedAt || new Date(),
        },
        { transaction }
      );

      await sect.increment('totalPower', { by: power, transaction });

      const members = await redis.smembers(REDIS_KEYS.SECT_MEMBERS(sectId));
      if (userId && !members.includes(userId)) {
        await redis.sadd(REDIS_KEYS.SECT_MEMBERS(sectId), userId);
      }

      await transaction.commit();

      eventEmitter.emitToSect(sectId, DiscipleEvents.DISCIPLE_CREATED, {
        discipleId: disciple.id,
        discipleName: disciple.name,
        userId,
        sectId,
        power,
      });

      return disciple;
    } catch (error) {
      await transaction.rollback();
      logger.error('创建弟子失败', error);
      throw createError('创建弟子失败', 500, 'CREATE_DISCIPLE_FAILED');
    }
  }

  static async getDiscipleById(discipleId: string): Promise<Disciple | null> {
    return Disciple.findByPk(discipleId, {
      include: [
        { association: 'skills', include: ['skill'] },
        { association: 'owner', attributes: ['id', 'nickname', 'avatar'] },
        { association: 'master', attributes: ['id', 'nickname', 'avatar'] },
        { association: 'sect', attributes: ['id', 'name'] },
      ],
    });
  }

  static async getDisciplesBySect(
    sectId: string,
    filters: {
      minLevel?: number;
      maxLevel?: number;
      minPower?: number;
      maxPower?: number;
      minLoyalty?: number;
      maxLoyalty?: number;
      isDefected?: boolean;
      sortBy?: 'level' | 'power' | 'loyalty' | 'name' | 'createdAt';
      sortOrder?: 'ASC' | 'DESC';
      page?: number;
      pageSize?: number;
    } = {}
  ): Promise<{ rows: Disciple[]; count: number }> {
    const where: Record<string, unknown> = { sectId };

    if (filters.minLevel !== undefined) {
      where.level = { ...(where.level as object), [Op.gte]: filters.minLevel };
    }
    if (filters.maxLevel !== undefined) {
      where.level = { ...(where.level as object), [Op.lte]: filters.maxLevel };
    }
    if (filters.minPower !== undefined) {
      where.power = { ...(where.power as object), [Op.gte]: filters.minPower };
    }
    if (filters.maxPower !== undefined) {
      where.power = { ...(where.power as object), [Op.lte]: filters.maxPower };
    }
    if (filters.minLoyalty !== undefined) {
      where.loyalty = { ...(where.loyalty as object), [Op.gte]: filters.minLoyalty };
    }
    if (filters.maxLoyalty !== undefined) {
      where.loyalty = { ...(where.loyalty as object), [Op.lte]: filters.maxLoyalty };
    }
    if (filters.isDefected !== undefined) {
      where.isDefected = filters.isDefected;
    }

    const sortBy = filters.sortBy || 'power';
    const sortOrder = filters.sortOrder || 'DESC';
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;

    const { rows, count } = await Disciple.findAndCountAll({
      where,
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [[sortBy, sortOrder]],
      include: [
        { association: 'owner', attributes: ['id', 'nickname', 'avatar'] },
        { association: 'skills', include: ['skill'] },
      ],
    });

    return { rows, count };
  }

  static async updateDiscipleStats(
    discipleId: string,
    updates: Partial<Omit<DiscipleAttributes, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>
  ): Promise<Disciple> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('已叛逃的弟子无法修改', 400, 'DISCIPLE_DEFECTED');
    }

    const validUpdates = Object.fromEntries(
      Object.entries(updates).filter(([key]) =>
        [
          'name',
          'level',
          'exp',
          'talent',
          'loyalty',
          'position',
          'masterId',
          'userId',
        ].includes(key)
      )
    );

    const transaction = await sequelize.transaction();

    try {
      const oldPower = disciple.power;
      await disciple.update(validUpdates, { transaction });

      if (validUpdates.level || validUpdates.talent) {
        const newPower = await this.calculatePower(discipleId, transaction);
        const powerDiff = newPower - oldPower;

        if (disciple.sectId) {
          await SectService.updateSectTotalPower(disciple.sectId, transaction);
        }

        eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.POWER_UPDATED, {
          discipleId,
          discipleName: disciple.name,
          oldPower,
          newPower,
          powerDiff,
        });
      }

      await transaction.commit();

      eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.DISCIPLE_UPDATED, {
        discipleId,
        updates: validUpdates,
      });

      return disciple;
    } catch (error) {
      await transaction.rollback();
      logger.error('更新弟子属性失败', error);
      throw createError('更新弟子属性失败', 500, 'UPDATE_DISCIPLE_FAILED');
    }
  }

  static async updateLoyalty(
    discipleId: string,
    amount: number
  ): Promise<{ loyalty: number; defected: boolean }> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      return { loyalty: disciple.loyalty, defected: true };
    }

    const newLoyalty = Math.max(
      this.MIN_LOYALTY,
      Math.min(this.MAX_LOYALTY, disciple.loyalty + amount)
    );

    await disciple.update({ loyalty: newLoyalty });

    eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.LOYALTY_CHANGED, {
      discipleId,
      discipleName: disciple.name,
      oldLoyalty: disciple.loyalty,
      newLoyalty,
      change: amount,
    });

    let defected = false;
    if (newLoyalty < this.DEFECTION_LOYALTY_THRESHOLD) {
      const shouldDefect = await SectService.checkDefection(discipleId);
      if (shouldDefect) {
        await SectService.handleDefection(discipleId);
        defected = true;
      }
    }

    return { loyalty: newLoyalty, defected };
  }

  static async addSkill(
    discipleId: string,
    skillId: string,
    level: number = 1
  ): Promise<DiscipleSkill> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('已叛逃的弟子无法学习功法', 400, 'DISCIPLE_DEFECTED');
    }

    const skill = await Skill.findByPk(skillId);
    if (!skill) {
      throw createError('功法不存在', 404, 'SKILL_NOT_FOUND');
    }

    const existingSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
    });
    if (existingSkill) {
      throw createError('该弟子已掌握此功法', 400, 'SKILL_ALREADY_LEARNED');
    }

    const transaction = await sequelize.transaction();

    try {
      const discipleSkill = await DiscipleSkill.create(
        {
          discipleId,
          skillId,
          level,
          exp: 0,
          mastery: 0,
          lastPracticedAt: new Date(),
        },
        { transaction }
      );

      const newPower = await this.calculatePower(discipleId, transaction);
      await disciple.update({ power: newPower }, { transaction });

      if (disciple.sectId) {
        await SectService.updateSectTotalPower(disciple.sectId, transaction);
      }

      await transaction.commit();

      eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.SKILL_ADDED, {
        discipleId,
        discipleName: disciple.name,
        skillId,
        skillName: skill.name,
        level,
      });

      return discipleSkill;
    } catch (error) {
      await transaction.rollback();
      logger.error('添加功法失败', error);
      throw createError('添加功法失败', 500, 'ADD_SKILL_FAILED');
    }
  }

  static async removeSkill(discipleId: string, skillId: string): Promise<void> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    const discipleSkill = await DiscipleSkill.findOne({
      where: { discipleId, skillId },
      include: ['skill'],
    });
    if (!discipleSkill) {
      throw createError('该弟子未掌握此功法', 404, 'SKILL_NOT_FOUND');
    }

    const transaction = await sequelize.transaction();

    try {
      await discipleSkill.destroy({ transaction });

      const newPower = await this.calculatePower(discipleId, transaction);
      await disciple.update({ power: newPower }, { transaction });

      if (disciple.sectId) {
        await SectService.updateSectTotalPower(disciple.sectId, transaction);
      }

      await transaction.commit();

      eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.SKILL_REMOVED, {
        discipleId,
        discipleName: disciple.name,
        skillId,
        skillName: discipleSkill.skill?.name,
      });
    } catch (error) {
      await transaction.rollback();
      logger.error('移除功法失败', error);
      throw createError('移除功法失败', 500, 'REMOVE_SKILL_FAILED');
    }
  }

  static async calculatePower(
    discipleId: string,
    transaction?: Transaction
  ): Promise<number> {
    const options: FindOptions = {
      include: [
        {
          association: 'skills',
          include: ['skill'],
        },
      ],
    };

    if (transaction) {
      options.transaction = transaction;
    }

    const disciple = await Disciple.findByPk(discipleId, options);

    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    const skills = (disciple.skills || []) as unknown as DiscipleSkillAttributes[];

    const buildingAttrs: BuildingAttributes[] = [];

    const stats = calculateCombatStats(
      disciple.level,
      disciple.talent,
      skills,
      buildingAttrs
    );

    const power = calcPower(stats);

    return power;
  }

  static async getDiscipleSkills(
    discipleId: string
  ): Promise<DiscipleSkill[]> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    return DiscipleSkill.findAll({
      where: { discipleId },
      include: ['skill'],
      order: [['mastery', 'DESC']],
    });
  }

  static async promoteDisciple(
    discipleId: string,
    newRole: UserRole
  ): Promise<User | null> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (!disciple.userId) {
      throw createError('NPC弟子无法提拔为门派成员角色', 400, 'NPC_CANNOT_PROMOTE');
    }

    if (!Object.values(UserRole).includes(newRole)) {
      throw createError('无效的角色', 400, 'INVALID_ROLE');
    }

    const user = await User.findByPk(disciple.userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    if (!user.sectId || user.sectId !== disciple.sectId) {
      throw createError('用户不属于该门派', 400, 'NOT_SECT_MEMBER');
    }

    await user.update({ role: newRole });

    eventEmitter.emitToSect(disciple.sectId, DiscipleEvents.DISCIPLE_PROMOTED, {
      discipleId,
      discipleName: disciple.name,
      userId: user.id,
      userName: user.nickname,
      oldRole: user.role,
      newRole,
    });

    eventEmitter.emitToSect(disciple.sectId, SectEvents.MEMBER_ROLE_CHANGED, {
      userId: user.id,
      userName: user.nickname,
      oldRole: user.role,
      newRole,
      sectId: disciple.sectId,
    });

    return user;
  }

  static async generateRandomDisciple(
    sectId: string,
    talentRange: { min: number; max: number } = { min: 20, max: 80 }
  ): Promise<Disciple> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const talent: Talent = {
      rootBone: randomInt(talentRange.min, talentRange.max),
      comprehension: randomInt(talentRange.min, talentRange.max),
      constitution: randomInt(talentRange.min, talentRange.max),
      luck: randomInt(talentRange.min, talentRange.max),
    };

    const avgTalent =
      (talent.rootBone + talent.comprehension + talent.constitution + talent.luck) / 4;

    let loyalty = 40 + Math.floor(avgTalent * 0.3) + randomInt(-10, 10);
    loyalty = Math.max(20, Math.min(80, loyalty));

    const level = randomInt(1, Math.max(1, Math.floor(avgTalent / 10)));

    const position = randomPosition();

    const discipleData: Partial<DiscipleCreationAttributes> = {
      name: randomName(),
      talent,
      loyalty,
      level,
      position,
      masterId: sect.masterId,
    };

    return this.createDisciple(sectId, undefined, discipleData);
  }
}

export default DiscipleService;
