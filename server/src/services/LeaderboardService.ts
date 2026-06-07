import { Op } from 'sequelize';
import { Sect, User, Disciple, Skill, Building, WarReport, DiscipleSkill } from '@/models';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { REDIS_KEYS } from '@shared/types';

export enum RankType {
  SECT_REPUTATION = 'sect_reputation',
  DISCIPLE_LEVEL = 'disciple_level',
  WAR_WIN_RATE = 'war_win_rate',
  SECT_POWER = 'sect_power',
}

interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  rank: number;
  avatar?: string;
  level?: number;
  memberCount?: number;
}

interface SectLeaderboardDetails {
  sect: Sect;
  buildings: Building[];
  disciples: {
    disciple: Disciple;
    skills: {
      discipleSkill: DiscipleSkill;
      skill: Skill;
    }[];
  }[];
  skills: Skill[];
}

interface PagedLeaderboardResult {
  entries: LeaderboardEntry[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export class LeaderboardService {
  private static readonly CACHE_TTL = 300;
  private static readonly FULL_LEADERBOARD_LIMIT = 100;

  static async updateSectReputationRank(sectId: string, reputation: number): Promise<void> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (reputation < -10000 || reputation > 10000) {
      throw createError('声望值必须在 -10000 到 10000 之间', 400, 'INVALID_REPUTATION');
    }

    const key = REDIS_KEYS.LEADERBOARD(RankType.SECT_REPUTATION);
    await redis.zadd(key, reputation, sectId);
    logger.info(`更新门派声望排名: sectId=${sectId}, reputation=${reputation}`);
  }

  static async updateDiscipleLevelRank(discipleId: string, level: number): Promise<void> {
    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (level < 1 || level > 1000) {
      throw createError('等级值无效', 400, 'INVALID_LEVEL');
    }

    const key = REDIS_KEYS.LEADERBOARD(RankType.DISCIPLE_LEVEL);
    await redis.zadd(key, level, discipleId);
    logger.info(`更新弟子等级排名: discipleId=${discipleId}, level=${level}`);
  }

  static async updateSectWarWinRateRank(sectId: string, wins: number, losses: number): Promise<void> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    if (wins < 0 || losses < 0) {
      throw createError('胜场数和败场数不能为负数', 400, 'INVALID_WIN_LOSS');
    }

    const total = wins + losses;
    const winRate = total > 0 ? (wins / total) * 100 : 0;

    const key = REDIS_KEYS.LEADERBOARD(RankType.WAR_WIN_RATE);
    await redis.zadd(key, Math.round(winRate * 100) / 100, sectId);
    logger.info(`更新门派战胜率排名: sectId=${sectId}, wins=${wins}, losses=${losses}, winRate=${winRate}%`);
  }

  static async getSectReputationLeaderboard(
    page: number = 1,
    pageSize: number = 20
  ): Promise<PagedLeaderboardResult> {
    return this.getPagedLeaderboard(RankType.SECT_REPUTATION, page, pageSize, 'sect');
  }

  static async getDiscipleLevelLeaderboard(
    page: number = 1,
    pageSize: number = 20
  ): Promise<PagedLeaderboardResult> {
    return this.getPagedLeaderboard(RankType.DISCIPLE_LEVEL, page, pageSize, 'disciple');
  }

  static async getWarWinRateLeaderboard(
    page: number = 1,
    pageSize: number = 20
  ): Promise<PagedLeaderboardResult> {
    return this.getPagedLeaderboard(RankType.WAR_WIN_RATE, page, pageSize, 'sect');
  }

  static async getSectPowerLeaderboard(
    page: number = 1,
    pageSize: number = 20
  ): Promise<PagedLeaderboardResult> {
    return this.getPagedLeaderboard(RankType.SECT_POWER, page, pageSize, 'sect');
  }

  static async getMySectRank(sectId: string, rankType: RankType): Promise<{ rank: number; score: number }> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    return this.getSectRank(sectId, rankType);
  }

  static async getSectRank(sectId: string, rankType: RankType): Promise<{ rank: number; score: number }> {
    const key = REDIS_KEYS.LEADERBOARD(rankType);
    const score = await redis.zscore(key, sectId);

    if (score === null) {
      throw createError('门派未在该排行榜中', 404, 'NOT_IN_LEADERBOARD');
    }

    const result = await redis.getClient().zrevrank(key, sectId);
    const rank = result !== null ? result + 1 : 0;

    return {
      rank,
      score: parseFloat(score),
    };
  }

  static async refreshAllLeaderboards(): Promise<void> {
    logger.info('开始刷新所有排行榜');

    try {
      await Promise.all([
        this.refreshSectReputationLeaderboard(),
        this.refreshDiscipleLevelLeaderboard(),
        this.refreshWarWinRateLeaderboard(),
        this.refreshSectPowerLeaderboard(),
      ]);
      logger.info('所有排行榜刷新完成');
    } catch (error) {
      logger.error('刷新排行榜失败:', error);
      throw createError('刷新排行榜失败', 500, 'REFRESH_LEADERBOARD_FAILED');
    }
  }

  static async cacheLeaderboard(rankType: RankType, data: LeaderboardEntry[]): Promise<void> {
    const key = `${REDIS_KEYS.LEADERBOARD(rankType)}:cache`;
    await redis.set(key, JSON.stringify(data), this.CACHE_TTL);
    logger.info(`缓存排行榜: rankType=${rankType}, entries=${data.length}`);
  }

  static async getLeaderboardFromCache(rankType: RankType): Promise<LeaderboardEntry[] | null> {
    const key = `${REDIS_KEYS.LEADERBOARD(rankType)}:cache`;
    const data = await redis.get(key);

    if (!data) {
      return null;
    }

    try {
      return JSON.parse(data) as LeaderboardEntry[];
    } catch {
      return null;
    }
  }

  static async getFullLeaderboard(rankType: RankType): Promise<LeaderboardEntry[]> {
    const type = rankType === RankType.DISCIPLE_LEVEL ? 'disciple' : 'sect';
    const key = REDIS_KEYS.LEADERBOARD(rankType);
    const results = await redis.zrevrange(key, 0, this.FULL_LEADERBOARD_LIMIT - 1);

    const entries: LeaderboardEntry[] = [];
    for (let i = 0; i < results.length; i += 2) {
      const id = results[i];
      const score = parseFloat(results[i + 1]);
      const rank = i / 2 + 1;

      const entry = await this.buildLeaderboardEntry(id, type, score, rank);
      if (entry) {
        entries.push(entry);
      }
    }

    return entries;
  }

  static async getSectDetailsForLeaderboard(sectId: string): Promise<SectLeaderboardDetails> {
    const sect = await Sect.findByPk(sectId, {
      include: [
        { association: 'master', attributes: ['id', 'nickname', 'avatar'] },
      ],
    });

    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const [buildings, disciples, skills] = await Promise.all([
      Building.findAll({
        where: { sectId },
        order: [['type', 'ASC']],
      }),
      Disciple.findAll({
        where: { sectId, isDefected: false },
        include: [
          {
            association: 'skills',
            include: [{ association: 'skill' }],
            required: false,
          },
        ],
        order: [['power', 'DESC']],
        limit: 10,
      }),
      Skill.findAll({
        where: { sectId },
        order: [['rarity', 'DESC'], ['level', 'DESC']],
      }),
    ]);

    const disciplesWithSkills = disciples.map((disciple) => ({
      disciple,
      skills: (disciple.skills || [])
        .filter((ds) => ds.skill !== undefined)
        .map((ds) => ({
          discipleSkill: ds,
          skill: ds.skill as Skill,
        })),
    }));

    return {
      sect,
      buildings,
      disciples: disciplesWithSkills,
      skills,
    };
  }

  private static async getPagedLeaderboard(
    rankType: RankType,
    page: number,
    pageSize: number,
    type: 'sect' | 'disciple'
  ): Promise<PagedLeaderboardResult> {
    if (page < 1) {
      throw createError('页码必须大于0', 400, 'INVALID_PAGE');
    }

    if (pageSize < 1 || pageSize > 100) {
      throw createError('每页数量必须在1到100之间', 400, 'INVALID_PAGE_SIZE');
    }

    const key = REDIS_KEYS.LEADERBOARD(rankType);
    const start = (page - 1) * pageSize;
    const stop = start + pageSize - 1;

    const results = await redis.zrevrange(key, start, stop);
    const totalResult = await redis.getClient().zcard(key);
    const total = totalResult || 0;

    const entries: LeaderboardEntry[] = [];
    for (let i = 0; i < results.length; i += 2) {
      const id = results[i];
      const score = parseFloat(results[i + 1]);
      const rank = start + i / 2 + 1;

      const entry = await this.buildLeaderboardEntry(id, type, score, rank);
      if (entry) {
        entries.push(entry);
      }
    }

    return {
      entries,
      total,
      page,
      pageSize,
      hasMore: stop < total - 1,
    };
  }

  private static async buildLeaderboardEntry(
    id: string,
    type: 'sect' | 'disciple',
    score: number,
    rank: number
  ): Promise<LeaderboardEntry | null> {
    try {
      if (type === 'sect') {
        const sect = await Sect.findByPk(id, {
          include: [{ association: 'master', attributes: ['avatar'] }],
        });
        if (!sect) return null;

        return {
          id: sect.id,
          name: sect.name,
          score,
          rank,
          avatar: sect.master?.avatar,
          level: sect.level,
          memberCount: sect.memberCount,
        };
      } else {
        const disciple = await Disciple.findByPk(id, {
          include: [{ association: 'owner', attributes: ['avatar', 'nickname'] }],
        });
        if (!disciple) return null;

        return {
          id: disciple.id,
          name: disciple.name,
          score,
          rank,
          avatar: disciple.owner?.avatar,
          level: disciple.level,
        };
      }
    } catch (error) {
      logger.error('构建排行榜条目失败:', error);
      return null;
    }
  }

  private static async refreshSectReputationLeaderboard(): Promise<void> {
    const key = REDIS_KEYS.LEADERBOARD(RankType.SECT_REPUTATION);
    await redis.del(key);

    const sects = await Sect.findAll({
      attributes: ['id', 'reputation'],
      where: { reputation: { [Op.ne]: 0 } },
    });

    for (const sect of sects) {
      await redis.zadd(key, sect.reputation, sect.id);
    }

    logger.info(`刷新门派声望排行榜完成，共 ${sects.length} 个门派`);
  }

  private static async refreshDiscipleLevelLeaderboard(): Promise<void> {
    const key = REDIS_KEYS.LEADERBOARD(RankType.DISCIPLE_LEVEL);
    await redis.del(key);

    const disciples = await Disciple.findAll({
      attributes: ['id', 'level'],
      where: { isDefected: false, level: { [Op.gt]: 1 } },
    });

    for (const disciple of disciples) {
      await redis.zadd(key, disciple.level, disciple.id);
    }

    logger.info(`刷新弟子等级排行榜完成，共 ${disciples.length} 名弟子`);
  }

  private static async refreshWarWinRateLeaderboard(): Promise<void> {
    const key = REDIS_KEYS.LEADERBOARD(RankType.WAR_WIN_RATE);
    await redis.del(key);

    const sects = await Sect.findAll({ attributes: ['id'] });

    for (const sect of sects) {
      const [wins, losses] = await Promise.all([
        WarReport.count({
          where: {
            [Op.or]: [
              { attackerSectId: sect.id, winner: 'attacker' },
              { defenderSectId: sect.id, winner: 'defender' },
            ],
          },
        }),
        WarReport.count({
          where: {
            [Op.or]: [
              { attackerSectId: sect.id, winner: 'defender' },
              { defenderSectId: sect.id, winner: 'attacker' },
            ],
          },
        }),
      ]);

      const total = wins + losses;
      if (total > 0) {
        const winRate = (wins / total) * 100;
        await redis.zadd(key, Math.round(winRate * 100) / 100, sect.id);
      }
    }

    logger.info(`刷新门派战胜率排行榜完成，共 ${sects.length} 个门派`);
  }

  private static async refreshSectPowerLeaderboard(): Promise<void> {
    const key = REDIS_KEYS.LEADERBOARD(RankType.SECT_POWER);
    await redis.del(key);

    const sects = await Sect.findAll({
      attributes: ['id', 'totalPower'],
      where: { totalPower: { [Op.gt]: 0 } },
    });

    for (const sect of sects) {
      await redis.zadd(key, Number(sect.totalPower), sect.id);
    }

    logger.info(`刷新门派总战力排行榜完成，共 ${sects.length} 个门派`);
  }
}

export default LeaderboardService;
