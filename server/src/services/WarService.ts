import { Op } from 'sequelize';
import {
  SectWar,
  WarReport,
  Sect,
  Disciple,
  User,
  Building,
  BattleMap,
  BattleMapUnit,
  WarReportParticipants,
} from '@/models';
import { WarStatus, WarParticipant, Position, REDIS_KEYS } from '@shared/types';
import { WAR_PREPARATION_MINUTES } from '@shared/constants';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { config } from '@/config';
import { calculateWarAdvantage } from '@/utils/gameLogic';

export interface WarRepresentative {
  discipleId: string;
  position: Position;
}

export interface BattleUnitData {
  discipleId: string;
  discipleName: string;
  attack: number;
  defense: number;
  hp: number;
  maxHp: number;
  speed: number;
  critical: number;
  power: number;
}

export interface BattleResult {
  winner: 'attacker' | 'defender' | 'draw';
  attackerScore: number;
  defenderScore: number;
  participants: {
    attacker: WarParticipant[];
    defender: WarParticipant[];
  };
  duration: number;
  battleLog: string[];
}

export class WarService {
  private static readonly WAR_PREPARATION = config.game.warPreparationMinutes * 60 * 1000;
  private static readonly BATTLE_MAP_WIDTH = 100;
  private static readonly BATTLE_MAP_HEIGHT = 100;

  static async declareWar(
    attackerSectId: string,
    defenderSectId: string,
    attackerUserId: string
  ): Promise<SectWar> {
    if (attackerSectId === defenderSectId) {
      throw createError('不能对自己门派宣战', 400, 'CANNOT_DECLARE_SELF');
    }

    const attackerSect = await Sect.findByPk(attackerSectId, {
      include: [{ model: User, as: 'master', attributes: ['id', 'nickname'] }],
    });
    if (!attackerSect) {
      throw createError('攻方门派不存在', 404, 'ATTACKER_SECT_NOT_FOUND');
    }

    const defenderSect = await Sect.findByPk(defenderSectId, {
      include: [{ model: User, as: 'master', attributes: ['id', 'nickname'] }],
    });
    if (!defenderSect) {
      throw createError('守方门派不存在', 404, 'DEFENDER_SECT_NOT_FOUND');
    }

    const attackerUser = await User.findByPk(attackerUserId);
    if (!attackerUser) {
      throw createError('宣战者不存在', 404, 'USER_NOT_FOUND');
    }

    if (attackerUser.sectId !== attackerSectId) {
      throw createError('宣战者不属于攻方门派', 403, 'NOT_ATTACKER_MEMBER');
    }

    if (attackerUser.role !== 'master' && attackerUser.role !== 'elder') {
      throw createError('只有掌门或长老才能宣战', 403, 'INSUFFICIENT_PERMISSION');
    }

    const activeWar = await SectWar.findOne({
      where: {
        [Op.or]: [
          { attackerSectId, defenderSectId },
          { attackerSectId: defenderSectId, defenderSectId: attackerSectId },
        ],
        status: { [Op.in]: [WarStatus.PREPARING, WarStatus.FIGHTING] },
      },
    });

    if (activeWar) {
      throw createError('两门派之间已有进行中的战斗', 400, 'ACTIVE_WAR_EXISTS');
    }

    if (attackerSect.memberCount < 3) {
      throw createError('攻方门派人数不足，无法宣战', 400, 'INSUFFICIENT_ATTACKER_MEMBERS');
    }

    if (defenderSect.memberCount < 3) {
      throw createError('守方门派人数不足，无法宣战', 400, 'INSUFFICIENT_DEFENDER_MEMBERS');
    }

    const attackerAdvantage = await this.calculateAdvantage(attackerSectId);
    const defenderAdvantage = await this.calculateAdvantage(defenderSectId);

    const battleMap = this.createBattleMap();

    const war = await SectWar.create({
      attackerSectId,
      defenderSectId,
      attackerPower: attackerSect.totalPower,
      defenderPower: defenderSect.totalPower,
      attackerAdvantage,
      defenderAdvantage,
      status: WarStatus.PREPARING,
      startTime: new Date(Date.now() + this.WAR_PREPARATION),
      battleMap,
    });

    await this.broadcastWarUpdate(war.id, {
      type: 'declared',
      warId: war.id,
      attackerSect: { id: attackerSect.id, name: attackerSect.name },
      defenderSect: { id: defenderSect.id, name: defenderSect.name },
      startTime: war.startTime,
      timestamp: new Date(),
    });

    logger.info(
      `宣战成功: warId=${war.id}, attackerSectId=${attackerSectId}, defenderSectId=${defenderSectId}, attackerUserId=${attackerUserId}`
    );

    return war;
  }

  static async acceptWar(
    defenderSectId: string,
    defenderUserId: string,
    representatives: WarRepresentative[]
  ): Promise<SectWar> {
    const defenderUser = await User.findByPk(defenderUserId);
    if (!defenderUser) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    if (defenderUser.sectId !== defenderSectId) {
      throw createError('用户不属于守方门派', 403, 'NOT_DEFENDER_MEMBER');
    }

    if (defenderUser.role !== 'master' && defenderUser.role !== 'elder') {
      throw createError('只有掌门或长老才能接受宣战', 403, 'INSUFFICIENT_PERMISSION');
    }

    const war = await SectWar.findOne({
      where: {
        defenderSectId,
        status: WarStatus.PREPARING,
      },
      include: [
        { model: Sect, as: 'attackerSect', attributes: ['id', 'name'] },
        { model: Sect, as: 'defenderSect', attributes: ['id', 'name'] },
      ],
    });

    if (!war) {
      throw createError('没有待接受的战斗', 404, 'NO_PENDING_WAR');
    }

    if (representatives.length < 3 || representatives.length > 10) {
      throw createError('参战代表人数必须在3-10人之间', 400, 'INVALID_REPRESENTATIVE_COUNT');
    }

    const discipleIds = representatives.map((r) => r.discipleId);
    const disciples = await Disciple.findAll({
      where: {
        id: { [Op.in]: discipleIds },
        sectId: defenderSectId,
        isDefected: false,
      },
    });

    if (disciples.length !== representatives.length) {
      throw createError('部分弟子不存在或不属于守方门派', 400, 'INVALID_DISCIPLES');
    }

    const battleMap = war.battleMap;
    representatives.forEach((rep, index) => {
      const disciple = disciples.find((d) => d.id === rep.discipleId);
      if (disciple) {
        const unit: BattleMapUnit = {
          discipleId: rep.discipleId,
          position: {
            x: rep.position.x || this.BATTLE_MAP_WIDTH - 10 + Math.random() * 10,
            y: rep.position.y || 20 + index * 8,
          },
          health: disciple.level * 100 + disciple.talent.constitution * 5,
          maxHealth: disciple.level * 100 + disciple.talent.constitution * 5,
          side: 'defender',
        };
        battleMap.units.push(unit);
      }
    });

    await war.update({ battleMap });

    await this.broadcastWarUpdate(war.id, {
      type: 'accepted',
      warId: war.id,
      defenderSectId,
      representatives: discipleIds,
      timestamp: new Date(),
    });

    logger.info(
      `接受宣战: warId=${war.id}, defenderSectId=${defenderSectId}, representatives=${representatives.length}人`
    );

    return war;
  }

  static async prepareWar(warId: string): Promise<SectWar> {
    const war = await SectWar.findByPk(warId, {
      include: [
        { model: Sect, as: 'attackerSect' },
        { model: Sect, as: 'defenderSect' },
      ],
    });

    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status !== WarStatus.PREPARING) {
      throw createError('战斗不在准备阶段', 400, 'NOT_PREPARING');
    }

    const defenderUnits = war.battleMap.units.filter((u) => u.side === 'defender');
    if (defenderUnits.length < 3) {
      throw createError('守方尚未选派足够参战代表', 400, 'INSUFFICIENT_DEFENDERS');
    }

    const attackerDisciples = await Disciple.findAll({
      where: {
        sectId: war.attackerSectId,
        isDefected: false,
      },
      order: [['power', 'DESC']],
      limit: defenderUnits.length,
    });

    if (attackerDisciples.length < 3) {
      throw createError('攻方可用弟子不足', 400, 'INSUFFICIENT_ATTACKERS');
    }

    const battleMap = war.battleMap;
    attackerDisciples.forEach((disciple, index) => {
      const existingUnit = battleMap.units.find((u) => u.discipleId === disciple.id);
      if (!existingUnit) {
        const unit: BattleMapUnit = {
          discipleId: disciple.id,
          position: {
            x: 5 + Math.random() * 10,
            y: 20 + index * 8,
          },
          health: disciple.level * 100 + disciple.talent.constitution * 5,
          maxHealth: disciple.level * 100 + disciple.talent.constitution * 5,
          side: 'attacker',
        };
        battleMap.units.push(unit);
      }
    });

    await war.update({ battleMap });

    const warRoomData = {
      warId: war.id,
      status: war.status,
      startTime: war.startTime,
      battleMap,
      attackerAdvantage: war.attackerAdvantage,
      defenderAdvantage: war.defenderAdvantage,
    };

    await redis.set(
      REDIS_KEYS.WAR_ROOM(war.id),
      JSON.stringify(warRoomData),
      24 * 3600
    );

    await this.broadcastWarUpdate(war.id, {
      type: 'preparing',
      warId: war.id,
      startTime: war.startTime,
      attackerCount: attackerDisciples.length,
      defenderCount: defenderUnits.length,
      timestamp: new Date(),
    });

    logger.info(`战斗准备完成: warId=${warId}`);

    return war;
  }

  static async startWar(warId: string): Promise<SectWar> {
    const war = await SectWar.findByPk(warId);
    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status !== WarStatus.PREPARING) {
      throw createError('战斗不在准备阶段', 400, 'NOT_PREPARING');
    }

    if (war.startTime > new Date()) {
      throw createError('战斗准备时间尚未结束', 400, 'PREPARATION_NOT_COMPLETE');
    }

    war.status = WarStatus.FIGHTING;
    war.startTime = new Date();
    await war.save();

    await this.broadcastWarUpdate(warId, {
      type: 'started',
      warId,
      timestamp: new Date(),
    });

    await redis.hset(REDIS_KEYS.WAR_ROOM(warId), 'status', WarStatus.FIGHTING);
    await redis.hset(REDIS_KEYS.WAR_ROOM(warId), 'actualStartTime', new Date().toISOString());

    logger.info(`战斗开始: warId=${warId}`);

    return war;
  }

  static async calculateAdvantage(sectId: string, warId?: string): Promise<number> {
    const sect = await Sect.findByPk(sectId, {
      include: [
        { model: Disciple, as: 'disciples', where: { isDefected: false } },
        { model: Building, as: 'buildings' },
      ],
    });

    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const totalPower = sect.totalPower;
    const memberCount = sect.disciples?.length || 0;
    const buildingLevels = sect.buildings?.map((b) => b.level) || [];

    let warBonus = 0;
    if (warId) {
      const war = await SectWar.findByPk(warId);
      if (war) {
        if (war.defenderSectId === sectId) {
          warBonus = 10;
        }
      }
    }

    const baseAdvantage = calculateWarAdvantage(totalPower, memberCount, buildingLevels);
    const totalAdvantage = Math.min(100, baseAdvantage + warBonus);

    return totalAdvantage;
  }

  static async simulateBattle(warId: string): Promise<BattleResult> {
    const war = await SectWar.findByPk(warId, {
      include: [
        { model: Sect, as: 'attackerSect' },
        { model: Sect, as: 'defenderSect' },
      ],
    });

    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status !== WarStatus.FIGHTING) {
      throw createError('战斗未在进行中', 400, 'NOT_FIGHTING');
    }

    const attackerUnits = war.battleMap.units.filter((u) => u.side === 'attacker');
    const defenderUnits = war.battleMap.units.filter((u) => u.side === 'defender');

    if (attackerUnits.length === 0 || defenderUnits.length === 0) {
      throw createError('双方参战人数不足', 400, 'INSUFFICIENT_COMBATANTS');
    }

    const attackerDiscipleIds = attackerUnits.map((u) => u.discipleId);
    const defenderDiscipleIds = defenderUnits.map((u) => u.discipleId);

    const allDiscipleIds = [...attackerDiscipleIds, ...defenderDiscipleIds];
    const disciples = await Disciple.findAll({
      where: { id: { [Op.in]: allDiscipleIds } },
    });

    const discipleMap = new Map(disciples.map((d) => [d.id, d]));

    const battleUnits: Record<string, BattleUnitData> = {};
    for (const unit of war.battleMap.units) {
      const disciple = discipleMap.get(unit.discipleId);
      if (disciple) {
        battleUnits[unit.discipleId] = {
          discipleId: disciple.id,
          discipleName: disciple.name,
          attack: disciple.level * 10 + disciple.talent.rootBone * 0.5,
          defense: disciple.level * 8 + disciple.talent.constitution * 0.6,
          hp: unit.health,
          maxHp: unit.maxHealth,
          speed: 10 + disciple.level * 0.5,
          critical: 5 + disciple.talent.luck * 0.2,
          power: disciple.power,
        };
      }
    }

    const participants: { attacker: WarParticipant[]; defender: WarParticipant[] } = {
      attacker: attackerUnits.map((u) => ({
        discipleId: u.discipleId,
        discipleName: battleUnits[u.discipleId]?.discipleName || '未知',
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        damageTaken: 0,
        survived: true,
      })),
      defender: defenderUnits.map((u) => ({
        discipleId: u.discipleId,
        discipleName: battleUnits[u.discipleId]?.discipleName || '未知',
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        damageTaken: 0,
        survived: true,
      })),
    };

    const participantMap = new Map<string, WarParticipant>();
    participants.attacker.forEach((p) => participantMap.set(p.discipleId, p));
    participants.defender.forEach((p) => participantMap.set(p.discipleId, p));

    const battleLog: string[] = [];
    let round = 0;
    const maxRounds = 50;
    const startTime = Date.now();

    let aliveAttackers = [...attackerDiscipleIds];
    let aliveDefenders = [...defenderDiscipleIds];

    const attackerAdvantageFactor = 1 + war.attackerAdvantage / 200;
    const defenderAdvantageFactor = 1 + war.defenderAdvantage / 200;

    while (round < maxRounds && aliveAttackers.length > 0 && aliveDefenders.length > 0) {
      round++;
      battleLog.push(`=== 第 ${round} 回合 ===`);

      const allAlive = [...aliveAttackers, ...aliveDefenders];
      allAlive.sort(
        (a, b) => (battleUnits[b]?.speed || 0) - (battleUnits[a]?.speed || 0)
      );

      for (const attackerId of allAlive) {
        const attackerUnit = battleUnits[attackerId];
        if (!attackerUnit || attackerUnit.hp <= 0) continue;

        const isAttackerSide = attackerDiscipleIds.includes(attackerId);
        const targets = isAttackerSide ? aliveDefenders : aliveAttackers;

        if (targets.length === 0) break;

        const targetId = targets[Math.floor(Math.random() * targets.length)];
        const targetUnit = battleUnits[targetId];
        if (!targetUnit) continue;

        const advantageFactor = isAttackerSide ? attackerAdvantageFactor : defenderAdvantageFactor;
        const isCritical = Math.random() * 100 < attackerUnit.critical;
        let damage = Math.max(
          1,
          Math.floor(
            (attackerUnit.attack * advantageFactor - targetUnit.defense * 0.5) *
              (isCritical ? 1.5 : 1) *
              (0.8 + Math.random() * 0.4)
          )
        );

        targetUnit.hp = Math.max(0, targetUnit.hp - damage);

        const attackerParticipant = participantMap.get(attackerId);
        const targetParticipant = participantMap.get(targetId);

        if (attackerParticipant) {
          attackerParticipant.damageDealt += damage;
        }

        if (targetParticipant) {
          targetParticipant.damageTaken += damage;
        }

        const attackerName = attackerUnit.discipleName;
        const targetName = targetUnit.discipleName;
        const critText = isCritical ? '【暴击】' : '';

        if (targetUnit.hp <= 0) {
          if (attackerParticipant) {
            attackerParticipant.kills++;
          }
          if (targetParticipant) {
            targetParticipant.deaths++;
            targetParticipant.survived = false;
          }

          if (isAttackerSide) {
            aliveDefenders = aliveDefenders.filter((id) => id !== targetId);
          } else {
            aliveAttackers = aliveAttackers.filter((id) => id !== targetId);
          }

          battleLog.push(
            `${critText}${attackerName} 对 ${targetName} 造成 ${damage} 点伤害，${targetName} 阵亡！`
          );
        } else {
          battleLog.push(
            `${critText}${attackerName} 对 ${targetName} 造成 ${damage} 点伤害，剩余血量 ${targetUnit.hp}`
          );
        }

        await this.broadcastWarUpdate(warId, {
          type: 'battle_action',
          round,
          attacker: { id: attackerId, name: attackerName },
          target: { id: targetId, name: targetName, hp: targetUnit.hp },
          damage,
          isCritical,
          timestamp: new Date(),
        });

        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      const battleState = {
        round,
        aliveAttackers: aliveAttackers.length,
        aliveDefenders: aliveDefenders.length,
        units: battleUnits,
        timestamp: new Date(),
      };

      await redis.hset(
        REDIS_KEYS.WAR_ROOM(warId),
        'battleState',
        JSON.stringify(battleState)
      );
    }

    const duration = Math.floor((Date.now() - startTime) / 1000);

    let winner: 'attacker' | 'defender' | 'draw';
    let attackerScore = aliveAttackers.length * 1000;
    let defenderScore = aliveDefenders.length * 1000;

    participants.attacker.forEach((p) => {
      attackerScore += p.kills * 100 + p.damageDealt;
    });
    participants.defender.forEach((p) => {
      defenderScore += p.kills * 100 + p.damageDealt;
    });

    if (aliveAttackers.length > 0 && aliveDefenders.length === 0) {
      winner = 'attacker';
    } else if (aliveDefenders.length > 0 && aliveAttackers.length === 0) {
      winner = 'defender';
    } else if (attackerScore > defenderScore) {
      winner = 'attacker';
    } else if (defenderScore > attackerScore) {
      winner = 'defender';
    } else {
      winner = 'draw';
    }

    battleLog.push(`=== 战斗结束 ===`);
    battleLog.push(`结果: ${winner === 'attacker' ? '攻方' : winner === 'defender' ? '守方' : '平局'} 获胜`);
    battleLog.push(`攻方得分: ${attackerScore}, 守方得分: ${defenderScore}`);
    battleLog.push(`战斗时长: ${duration} 秒`);

    const result: BattleResult = {
      winner,
      attackerScore,
      defenderScore,
      participants,
      duration,
      battleLog,
    };

    logger.info(
      `战斗模拟完成: warId=${warId}, winner=${winner}, duration=${duration}s`
    );

    return result;
  }

  static async processBattleResult(
    warId: string,
    winner: 'attacker' | 'defender' | 'draw',
    battleData: BattleResult
  ): Promise<SectWar> {
    const war = await SectWar.findByPk(warId, {
      include: [
        { model: Sect, as: 'attackerSect' },
        { model: Sect, as: 'defenderSect' },
      ],
    });

    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status !== WarStatus.FIGHTING) {
      throw createError('战斗未在进行中', 400, 'NOT_FIGHTING');
    }

    war.status = WarStatus.FINISHED;
    war.winner = winner;
    war.endTime = new Date();
    await war.save();

    const winnerSectId = winner === 'attacker' ? war.attackerSectId : winner === 'defender' ? war.defenderSectId : null;
    const loserSectId = winner === 'attacker' ? war.defenderSectId : winner === 'defender' ? war.attackerSectId : null;

    if (winnerSectId && war.attackerSect && war.defenderSect) {
      const winnerSect = winner === 'attacker' ? war.attackerSect : war.defenderSect;
      const loserSect = winner === 'attacker' ? war.defenderSect : war.attackerSect;

      const reputationChange = 50 + Math.floor(Math.random() * 50);
      winnerSect.reputation = Math.min(10000, winnerSect.reputation + reputationChange);
      loserSect.reputation = Math.max(-10000, loserSect.reputation - Math.floor(reputationChange * 0.5));

      const silverReward = 1000 + Math.floor(Math.random() * 2000);
      const winnerUsers = await User.findAll({ where: { sectId: winnerSectId } });
      for (const user of winnerUsers) {
        user.silver += Math.floor(silverReward / winnerUsers.length);
        await user.save();
      }

      battleData.participants.attacker.forEach(async (p) => {
        const disciple = await Disciple.findByPk(p.discipleId);
        if (disciple && p.survived) {
          disciple.exp += 200 + p.kills * 50;
          await disciple.save();
        }
      });

      battleData.participants.defender.forEach(async (p) => {
        const disciple = await Disciple.findByPk(p.discipleId);
        if (disciple && p.survived) {
          disciple.exp += 200 + p.kills * 50;
          await disciple.save();
        }
      });

      await winnerSect.save();
      await loserSect.save();
    }

    await this.broadcastWarUpdate(warId, {
      type: 'result_processed',
      warId,
      winner,
      battleData,
      timestamp: new Date(),
    });

    logger.info(`战斗结果处理完成: warId=${warId}, winner=${winner}`);

    return war;
  }

  static async generateWarReport(warId: string): Promise<WarReport> {
    const war = await SectWar.findByPk(warId, {
      include: [
        { model: Sect, as: 'attackerSect' },
        { model: Sect, as: 'defenderSect' },
      ],
    });

    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status !== WarStatus.FINISHED) {
      throw createError('战斗尚未结束', 400, 'WAR_NOT_FINISHED');
    }

    const existingReport = await WarReport.findOne({ where: { warId } });
    if (existingReport) {
      return existingReport;
    }

    const battleResult = await this.simulateBattle(warId);
    await this.processBattleResult(warId, battleResult.winner, battleResult);

    const totalKills =
      battleResult.participants.attacker.reduce((sum, p) => sum + p.kills, 0) +
      battleResult.participants.defender.reduce((sum, p) => sum + p.kills, 0);

    const totalDeaths =
      battleResult.participants.attacker.filter((p) => !p.survived).length +
      battleResult.participants.defender.filter((p) => !p.survived).length;

    const participants: WarReportParticipants = {
      attacker: battleResult.participants.attacker,
      defender: battleResult.participants.defender,
    };

    const report = await WarReport.create({
      warId,
      attackerSectId: war.attackerSectId,
      defenderSectId: war.defenderSectId,
      winner: battleResult.winner,
      totalKills,
      totalDeaths,
      participants,
      duration: battleResult.duration,
    });

    await this.broadcastWarUpdate(warId, {
      type: 'report_generated',
      warId,
      reportId: report.id,
      timestamp: new Date(),
    });

    await redis.del(REDIS_KEYS.WAR_ROOM(warId));

    logger.info(`战报生成: warId=${warId}, reportId=${report.id}`);

    return report;
  }

  static async getWarById(warId: string): Promise<SectWar> {
    const war = await SectWar.findByPk(warId, {
      include: [
        { model: Sect, as: 'attackerSect', attributes: ['id', 'name', 'level', 'totalPower'] },
        { model: Sect, as: 'defenderSect', attributes: ['id', 'name', 'level', 'totalPower'] },
        { model: WarReport, as: 'report' },
      ],
    });

    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    return war;
  }

  static async getWarsBySect(
    sectId: string,
    status?: WarStatus
  ): Promise<SectWar[]> {
    const where: Record<string, unknown> = {
      [Op.or]: [{ attackerSectId: sectId }, { defenderSectId: sectId }],
    };

    if (status) {
      where.status = status;
    }

    return SectWar.findAll({
      where,
      include: [
        { model: Sect, as: 'attackerSect', attributes: ['id', 'name'] },
        { model: Sect, as: 'defenderSect', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  static async getActiveWars(): Promise<SectWar[]> {
    return SectWar.findAll({
      where: {
        status: { [Op.in]: [WarStatus.PREPARING, WarStatus.FIGHTING] },
      },
      include: [
        { model: Sect, as: 'attackerSect', attributes: ['id', 'name'] },
        { model: Sect, as: 'defenderSect', attributes: ['id', 'name'] },
      ],
      order: [['startTime', 'ASC']],
    });
  }

  static async sendWarInvitation(
    attackerSectId: string,
    targetSectId: string,
    message: string
  ): Promise<{ success: boolean; invitation: Record<string, unknown> }> {
    if (attackerSectId === targetSectId) {
      throw createError('不能向自己门派发送战帖', 400, 'CANNOT_INVITE_SELF');
    }

    const attackerSect = await Sect.findByPk(attackerSectId);
    if (!attackerSect) {
      throw createError('攻方门派不存在', 404, 'ATTACKER_SECT_NOT_FOUND');
    }

    const targetSect = await Sect.findByPk(targetSectId);
    if (!targetSect) {
      throw createError('目标门派不存在', 404, 'TARGET_SECT_NOT_FOUND');
    }

    if (!message || message.length < 10 || message.length > 500) {
      throw createError('战帖内容长度必须在10-500字之间', 400, 'INVALID_MESSAGE_LENGTH');
    }

    const activeWar = await SectWar.findOne({
      where: {
        [Op.or]: [
          { attackerSectId, defenderSectId: targetSectId },
          { attackerSectId: targetSectId, defenderSectId: attackerSectId },
        ],
        status: { [Op.in]: [WarStatus.PREPARING, WarStatus.FIGHTING] },
      },
    });

    if (activeWar) {
      throw createError('两门派之间已有进行中的战斗', 400, 'ACTIVE_WAR_EXISTS');
    }

    const invitation = {
      fromSectId: attackerSectId,
      fromSectName: attackerSect.name,
      toSectId: targetSectId,
      toSectName: targetSect.name,
      message,
      sentAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };

    const invitationKey = `war:invitation:${attackerSectId}:${targetSectId}`;
    await redis.set(invitationKey, JSON.stringify(invitation), 24 * 3600);

    await this.broadcastWarUpdate('', {
      type: 'invitation_sent',
      invitation,
      timestamp: new Date(),
    });

    logger.info(
      `战帖发送: from=${attackerSectId}(${attackerSect.name}), to=${targetSectId}(${targetSect.name})`
    );

    return { success: true, invitation };
  }

  static async endWar(warId: string): Promise<{ war: SectWar; report?: WarReport }> {
    const war = await SectWar.findByPk(warId);
    if (!war) {
      throw createError('战斗不存在', 404, 'WAR_NOT_FOUND');
    }

    if (war.status === WarStatus.FINISHED) {
      const report = await WarReport.findOne({ where: { warId } });
      return { war, report: report || undefined };
    }

    if (war.status === WarStatus.FIGHTING) {
      const battleResult = await this.simulateBattle(warId);
      await this.processBattleResult(warId, battleResult.winner, battleResult);
    } else {
      war.status = WarStatus.FINISHED;
      war.winner = 'draw';
      war.endTime = new Date();
      await war.save();
    }

    const report = await this.generateWarReport(warId);

    await this.broadcastWarUpdate(warId, {
      type: 'war_ended',
      warId,
      winner: war.winner,
      reportId: report.id,
      timestamp: new Date(),
    });

    await redis.del(REDIS_KEYS.WAR_ROOM(warId));

    logger.info(`战斗结束: warId=${warId}, winner=${war.winner}`);

    return { war, report };
  }

  private static createBattleMap(): BattleMap {
    const obstacles: { x: number; y: number; type: string }[] = [];
    const obstacleCount = 15 + Math.floor(Math.random() * 10);

    for (let i = 0; i < obstacleCount; i++) {
      obstacles.push({
        x: 20 + Math.floor(Math.random() * 60),
        y: 10 + Math.floor(Math.random() * 80),
        type: ['rock', 'tree', 'pit'][Math.floor(Math.random() * 3)],
      });
    }

    return {
      width: this.BATTLE_MAP_WIDTH,
      height: this.BATTLE_MAP_HEIGHT,
      units: [],
      obstacles,
    };
  }

  private static async broadcastWarUpdate(warId: string, data: Record<string, unknown>): Promise<void> {
    try {
      const channel = warId ? `war:${warId}:updates` : 'war:global:updates';
      await redis.publish(channel, JSON.stringify(data));
    } catch (error) {
      logger.error('广播战斗更新失败:', error);
    }
  }
}

export default WarService;
