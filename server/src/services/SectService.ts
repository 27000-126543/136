import { Op, Transaction } from 'sequelize';
import { Sect, User, Disciple, Skill, UserRole, RecruitmentThreshold } from '@/models';
import type { SectCreationAttributes, DiscipleCreationAttributes } from '@/models';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { calculateRecruitmentThreshold as calcThreshold } from '@/utils/gameLogic';
import { eventEmitter, SectEvents } from '@/utils/eventEmitter';
import { REDIS_KEYS, SectPurpose, SectStyle } from '@shared/types';
import { sequelize } from '@/config/database';
import { DiscipleService } from './DiscipleService';

export class SectService {
  private static readonly DEFECTION_LOYALTY_THRESHOLD = 20;
  private static readonly DEFECTION_RISK_BASE = 0.1;
  private static readonly SKILL_LEAK_THRESHOLD = 50;

  static async createSect(
    userId: string,
    name: string,
    description: string,
    purpose: SectPurpose,
    style: SectStyle
  ): Promise<Sect> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    if (user.sectId) {
      throw createError('您已加入门派，无法创建新门派', 400, 'ALREADY_IN_SECT');
    }

    const existingSect = await Sect.findOne({ where: { name } });
    if (existingSect) {
      throw createError('门派名称已存在', 400, 'SECT_NAME_EXISTS');
    }

    const transaction = await sequelize.transaction();

    try {
      const sect = await Sect.create(
        {
          name,
          description,
          purpose,
          style,
          masterId: userId,
          reputation: 0,
          totalPower: 0,
          memberCount: 1,
          maxMembers: 10,
          level: 1,
          recruitmentThreshold: {
            minTalent: 20,
            minLoyalty: 30,
            minLevel: 1,
          },
        },
        { transaction }
      );

      await user.update(
        {
          sectId: sect.id,
          role: UserRole.MASTER,
        },
        { transaction }
      );

      await redis.sadd(REDIS_KEYS.SECT_MEMBERS(sect.id), userId);

      await transaction.commit();

      eventEmitter.broadcast(SectEvents.SECT_CREATED, {
        sectId: sect.id,
        name: sect.name,
        masterId: userId,
        masterName: user.nickname,
      });

      return sect;
    } catch (error) {
      await transaction.rollback();
      logger.error('创建门派失败', error);
      throw createError('创建门派失败', 500, 'CREATE_SECT_FAILED');
    }
  }

  static async joinSect(userId: string, sectId: string): Promise<User> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    if (user.sectId) {
      throw createError('您已加入门派', 400, 'ALREADY_IN_SECT');
    }

    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (sect.memberCount >= sect.maxMembers) {
      throw createError('门派人数已满', 400, 'SECT_FULL');
    }

    const threshold = await this.getRecruitmentThreshold(sectId);
    const userPower = user.level * 10;

    if (user.level < threshold.minLevel) {
      throw createError(
        `等级不足，需要等级 ${threshold.minLevel}`,
        400,
        'LEVEL_TOO_LOW'
      );
    }

    const transaction = await sequelize.transaction();

    try {
      await user.update(
        {
          sectId,
          role: UserRole.DISCIPLE,
        },
        { transaction }
      );

      await sect.increment('memberCount', { transaction });

      await redis.sadd(REDIS_KEYS.SECT_MEMBERS(sectId), userId);

      await transaction.commit();

      eventEmitter.emitToSect(sectId, SectEvents.MEMBER_JOINED, {
        userId,
        userName: user.nickname,
        sectId,
        sectName: sect.name,
      });

      return user;
    } catch (error) {
      await transaction.rollback();
      logger.error('加入门派失败', error);
      throw createError('加入门派失败', 500, 'JOIN_SECT_FAILED');
    }
  }

  static async leaveSect(userId: string, sectId: string): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    if (user.sectId !== sectId) {
      throw createError('您不属于该门派', 400, 'NOT_SECT_MEMBER');
    }

    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (sect.masterId === userId) {
      throw createError('掌门不能离开门派，请先解散或转让掌门', 400, 'MASTER_CANNOT_LEAVE');
    }

    const transaction = await sequelize.transaction();

    try {
      await user.update(
        {
          sectId: undefined,
          role: UserRole.DISCIPLE,
        },
        { transaction }
      );

      await sect.decrement('memberCount', { transaction });

      await redis.srem(REDIS_KEYS.SECT_MEMBERS(sectId), userId);

      await transaction.commit();

      eventEmitter.emitToSect(sectId, SectEvents.MEMBER_LEFT, {
        userId,
        userName: user.nickname,
        sectId,
      });
    } catch (error) {
      await transaction.rollback();
      logger.error('离开门派失败', error);
      throw createError('离开门派失败', 500, 'LEAVE_SECT_FAILED');
    }
  }

  static async updateSectInfo(
    sectId: string,
    updates: Partial<{
      name: string;
      description: string;
      purpose: string;
      style: string;
      recruitmentThreshold: number;
    }>
  ): Promise<Sect> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (updates.name && updates.name !== sect.name) {
      const existingSect = await Sect.findOne({
        where: { name: updates.name, id: { [Op.ne]: sectId } },
      });
      if (existingSect) {
        throw createError('门派名称已存在', 400, 'SECT_NAME_EXISTS');
      }
    }

    const validUpdates = Object.fromEntries(
      Object.entries(updates).filter(([key]) =>
        ['name', 'description', 'purpose', 'style', 'recruitmentThreshold'].includes(key)
      )
    );

    await sect.update(validUpdates);

    eventEmitter.emitToSect(sectId, SectEvents.SECT_UPDATED, {
      sectId,
      updates: validUpdates,
    });

    return sect;
  }

  static async getRecruitmentThreshold(sectId: string): Promise<{
    minTalent: number;
    minLoyalty: number;
    minLevel: number;
  }> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const disciples = await Disciple.findAll({
      where: { sectId, isDefected: false },
      attributes: ['power'],
    });

    const averagePower =
      disciples.length > 0
        ? disciples.reduce((sum, d) => sum + (d.power || 0), 0) / disciples.length
        : 0;

    return calcThreshold(sect.reputation, averagePower, sect.memberCount);
  }

  static async recruitDisciple(
    sectId: string,
    discipleData: Omit<DiscipleCreationAttributes, 'sectId'>
  ): Promise<Disciple> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const threshold = await this.getRecruitmentThreshold(sectId);

    const avgTalent =
      (discipleData.talent.rootBone +
        discipleData.talent.comprehension +
        discipleData.talent.constitution +
        discipleData.talent.luck) /
      4;

    if (avgTalent < threshold.minTalent) {
      throw createError(
        `资质不足，平均资质需要 ${threshold.minTalent}`,
        400,
        'TALENT_TOO_LOW'
      );
    }

    if (discipleData.loyalty < threshold.minLoyalty) {
      throw createError(
        `忠诚度不足，需要 ${threshold.minLoyalty}`,
        400,
        'LOYALTY_TOO_LOW'
      );
    }

    if (discipleData.level < threshold.minLevel) {
      throw createError(
        `等级不足，需要等级 ${threshold.minLevel}`,
        400,
        'LEVEL_TOO_LOW'
      );
    }

    const disciple = await DiscipleService.createDisciple(sectId, undefined, discipleData);

    eventEmitter.emitToSect(sectId, SectEvents.DISCIPLE_RECRUITED, {
      discipleId: disciple.id,
      discipleName: disciple.name,
      sectId,
    });

    return disciple;
  }

  static async kickMember(sectId: string, memberId: string): Promise<void> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const user = await User.findByPk(memberId);
    if (!user || user.sectId !== sectId) {
      throw createError('该用户不是门派成员', 404, 'NOT_SECT_MEMBER');
    }

    if (sect.masterId === memberId) {
      throw createError('不能踢出门派掌门', 400, 'CANNOT_KICK_MASTER');
    }

    const transaction = await sequelize.transaction();

    try {
      await user.update(
        {
          sectId: undefined,
          role: UserRole.DISCIPLE,
        },
        { transaction }
      );

      await sect.decrement('memberCount', { transaction });

      await redis.srem(REDIS_KEYS.SECT_MEMBERS(sectId), memberId);

      await transaction.commit();

      eventEmitter.emitToSect(sectId, SectEvents.MEMBER_KICKED, {
        userId: memberId,
        userName: user.nickname,
        sectId,
      });

      eventEmitter.emitToUser(memberId, SectEvents.MEMBER_KICKED, {
        sectId,
        sectName: sect.name,
      });
    } catch (error) {
      await transaction.rollback();
      logger.error('踢出成员失败', error);
      throw createError('踢出成员失败', 500, 'KICK_MEMBER_FAILED');
    }
  }

  static async changeMemberRole(
    sectId: string,
    memberId: string,
    newRole: UserRole
  ): Promise<User> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const user = await User.findByPk(memberId);
    if (!user || user.sectId !== sectId) {
      throw createError('该用户不是门派成员', 404, 'NOT_SECT_MEMBER');
    }

    if (!Object.values(UserRole).includes(newRole)) {
      throw createError('无效的角色', 400, 'INVALID_ROLE');
    }

    if (newRole === UserRole.MASTER && sect.masterId !== memberId) {
      const transaction = await sequelize.transaction();

      try {
        const oldMaster = await User.findByPk(sect.masterId, { transaction });
        if (oldMaster) {
          await oldMaster.update({ role: UserRole.ELDER }, { transaction });
        }

        await user.update({ role: UserRole.MASTER }, { transaction });
        await sect.update({ masterId: memberId }, { transaction });

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        logger.error('转让掌门失败', error);
        throw createError('转让掌门失败', 500, 'TRANSFER_MASTER_FAILED');
      }
    } else {
      await user.update({ role: newRole });
    }

    eventEmitter.emitToSect(sectId, SectEvents.MEMBER_ROLE_CHANGED, {
      userId: memberId,
      userName: user.nickname,
      oldRole: user.role,
      newRole,
      sectId,
    });

    return user;
  }

  static async disbandSect(sectId: string, userId: string): Promise<void> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (sect.masterId !== userId) {
      throw createError('只有掌门才能解散门派', 403, 'PERMISSION_DENIED');
    }

    const transaction = await sequelize.transaction();

    try {
      await User.update(
        { sectId: undefined, role: UserRole.DISCIPLE },
        { where: { sectId }, transaction }
      );

      await Disciple.update(
        { sectId: '', isDefected: true, defectedAt: new Date() },
        { where: { sectId }, transaction }
      );

      await sect.destroy({ transaction });

      await redis.del(REDIS_KEYS.SECT_MEMBERS(sectId));

      await transaction.commit();

      eventEmitter.broadcast(SectEvents.SECT_DISBANDED, {
        sectId,
        sectName: sect.name,
        masterId: userId,
      });
    } catch (error) {
      await transaction.rollback();
      logger.error('解散门派失败', error);
      throw createError('解散门派失败', 500, 'DISBAND_SECT_FAILED');
    }
  }

  static async getSectById(
    sectId: string,
    includeDetails: boolean = false
  ): Promise<Sect | null> {
    const includeOptions = includeDetails
      ? [
          { association: 'master', attributes: ['id', 'nickname', 'avatar', 'level'] },
          { association: 'members', attributes: ['id', 'nickname', 'avatar', 'level', 'role'] },
          { association: 'disciples', where: { isDefected: false }, required: false },
          { association: 'buildings', required: false },
          { association: 'skills', required: false },
        ]
      : [
          { association: 'master', attributes: ['id', 'nickname', 'avatar'] },
        ];

    return Sect.findByPk(sectId, { include: includeOptions });
  }

  static async listSects(
    page: number = 1,
    pageSize: number = 20,
    filters: {
      name?: string;
      purpose?: string;
      style?: string;
      minReputation?: number;
      maxReputation?: number;
    } = {}
  ): Promise<{ rows: Sect[]; count: number }> {
    const where: Record<string, unknown> = {};

    if (filters.name) {
      where.name = { [Op.like]: `%${filters.name}%` };
    }
    if (filters.purpose) {
      where.purpose = filters.purpose;
    }
    if (filters.style) {
      where.style = filters.style;
    }
    if (filters.minReputation !== undefined) {
      where.reputation = { ...(where.reputation as object), [Op.gte]: filters.minReputation };
    }
    if (filters.maxReputation !== undefined) {
      where.reputation = { ...(where.reputation as object), [Op.lte]: filters.maxReputation };
    }

    const { rows, count } = await Sect.findAndCountAll({
      where,
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [
        ['reputation', 'DESC'],
        ['totalPower', 'DESC'],
      ],
      include: [
        { association: 'master', attributes: ['id', 'nickname', 'avatar'] },
      ],
    });

    return { rows, count };
  }

  static async updateSectReputation(sectId: string, amount: number): Promise<number> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const newReputation = Math.max(-10000, Math.min(10000, sect.reputation + amount));
    await sect.update({ reputation: newReputation });

    eventEmitter.emitToSect(sectId, SectEvents.REPUTATION_UPDATED, {
      sectId,
      oldReputation: sect.reputation,
      newReputation,
      change: amount,
    });

    return newReputation;
  }

  static async checkDefection(discipleId: string): Promise<boolean> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      return true;
    }

    if (disciple.loyalty >= this.DEFECTION_LOYALTY_THRESHOLD) {
      return false;
    }

    const loyaltyFactor = (this.DEFECTION_LOYALTY_THRESHOLD - disciple.loyalty) / 100;
    const defectionChance = this.DEFECTION_RISK_BASE + loyaltyFactor;

    return Math.random() < defectionChance;
  }

  static async handleDefection(discipleId: string): Promise<Disciple> {
    const disciple = await Disciple.findByPk(discipleId, {
      include: [{ association: 'skills', include: ['skill'] }],
    });
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('该弟子已叛逃', 400, 'ALREADY_DEFECTED');
    }

    const transaction = await sequelize.transaction();

    try {
      const leakedSkills: string[] = [];
      const discipleSkills = disciple.skills || [];

      for (const ds of discipleSkills) {
        if (ds.mastery >= this.SKILL_LEAK_THRESHOLD && ds.skill) {
          leakedSkills.push(ds.skillId);

          await Skill.update(
            {
              sectId: undefined,
            },
            {
              where: { id: ds.skillId, sectId: disciple.sectId },
              transaction,
            }
          );

          eventEmitter.broadcast(SectEvents.SKILL_LEAKED, {
            skillId: ds.skillId,
            skillName: ds.skill.name,
            discipleId,
            discipleName: disciple.name,
            sectId: disciple.sectId,
          });
        }
      }

      await disciple.update(
        {
          isDefected: true,
          defectedAt: new Date(),
          leakedSkills,
          sectId: '',
        },
        { transaction }
      );

      const sect = await Sect.findByPk(disciple.sectId, { transaction });
      if (sect) {
        await sect.decrement('totalPower', {
          by: disciple.power,
          transaction,
        });
      }

      await transaction.commit();

      eventEmitter.emitToSect(disciple.sectId, SectEvents.DISCIPLE_DEFECTED, {
        discipleId,
        discipleName: disciple.name,
        sectId: disciple.sectId,
        leakedSkills,
        lostPower: disciple.power,
      });

      return disciple;
    } catch (error) {
      await transaction.rollback();
      logger.error('处理叛逃失败', error);
      throw createError('处理叛逃失败', 500, 'HANDLE_DEFECTION_FAILED');
    }
  }

  static async updateSectTotalPower(sectId: string, transaction?: Transaction): Promise<number> {
    const disciples = await Disciple.findAll({
      where: { sectId, isDefected: false },
      attributes: ['power'],
      transaction,
    });

    const totalPower = disciples.reduce((sum, d) => sum + (d.power || 0), 0);

    await Sect.update({ totalPower }, { where: { id: sectId }, transaction });

    return totalPower;
  }
}

export default SectService;
