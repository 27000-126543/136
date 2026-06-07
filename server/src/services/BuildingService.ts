import { Transaction } from 'sequelize';
import { Building, BuildingContribution, Disciple, Sect } from '@/models';
import { BuildingType, REDIS_KEYS } from '@shared/types';
import { BUILDING_NAMES, BUILDING_EFFECTS } from '@shared/constants';
import { calculateBuildingUpgradeCost } from '@/utils/gameLogic';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { sequelize } from '@/config/database';

export interface UpgradeCost {
  silver: number;
  ironOre: number;
  wood: number;
  silk: number;
}

export interface BuildingEffect {
  type: BuildingType;
  name: string;
  description: string;
  bonus: Record<string, number>;
}

export class BuildingService {
  static async initializeBuildings(sectId: string): Promise<Building[]> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const existingBuildings = await Building.count({ where: { sectId } });
    if (existingBuildings > 0) {
      throw createError('门派建筑已初始化', 400, 'BUILDINGS_ALREADY_INITIALIZED');
    }

    const buildingTypes = [
      BuildingType.TRAINING_ROOM,
      BuildingType.SUTRA_PAVILION,
      BuildingType.ALCHEMY_LAB,
      BuildingType.ARENA,
    ];

    const buildings = buildingTypes.map((type) => ({
      sectId,
      type,
      level: 1,
      totalContribution: 0,
      upgradeProgress: 0,
    }));

    const createdBuildings = await Building.bulkCreate(buildings);
    return createdBuildings;
  }

  static async getBuildingsBySect(sectId: string): Promise<Building[]> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const buildings = await Building.findAll({
      where: { sectId },
      order: [['type', 'ASC']],
    });

    return buildings;
  }

  static async getBuildingById(buildingId: string): Promise<Building> {
    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    return building;
  }

  static async contributeToBuilding(
    buildingId: string,
    discipleId: string,
    silver: number,
    materials: Record<string, number> = {}
  ): Promise<{ contribution: BuildingContribution; building: Building }> {
    if (silver <= 0 && Object.keys(materials).length === 0) {
      throw createError('贡献资源不能为空', 400, 'EMPTY_CONTRIBUTION');
    }

    if (silver < 0) {
      throw createError('银两不能为负数', 400, 'INVALID_SILVER');
    }

    for (const [, value] of Object.entries(materials)) {
      if (value <= 0) {
        throw createError('材料数量必须大于0', 400, 'INVALID_MATERIAL_AMOUNT');
      }
    }

    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    if (building.level >= 10) {
      throw createError('建筑已达最高等级', 400, 'MAX_LEVEL_REACHED');
    }

    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.sectId !== building.sectId) {
      throw createError('弟子不属于该门派', 403, 'DISCIPLE_NOT_IN_SECT');
    }

    const upgradeCost = this.calculateUpgradeCost(building.level);
    const totalCost = upgradeCost.silver + upgradeCost.ironOre + upgradeCost.wood + upgradeCost.silk;

    const silverValue = silver;
    let materialsValue = 0;
    for (const [, value] of Object.entries(materials)) {
      materialsValue += value;
    }
    const totalContributionValue = silverValue + materialsValue;

    const progressIncrease = Math.min(100 - building.upgradeProgress, (totalContributionValue / totalCost) * 100);

    let result: { contribution: BuildingContribution; building: Building };

    await sequelize.transaction(async (t: Transaction) => {
      const contribution = await BuildingContribution.create(
        {
          buildingId,
          discipleId,
          silver,
          materials,
        },
        { transaction: t }
      );

      const updatedBuilding = await building.update(
        {
          totalContribution: building.totalContribution + totalContributionValue,
          upgradeProgress: Math.min(100, building.upgradeProgress + progressIncrease),
        },
        { transaction: t }
      );

      result = { contribution, building: updatedBuilding };
    });

    return result!;
  }

  static async checkUpgradeReady(buildingId: string): Promise<{ ready: boolean; progress: number; cost: UpgradeCost }> {
    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    if (building.level >= 10) {
      throw createError('建筑已达最高等级', 400, 'MAX_LEVEL_REACHED');
    }

    const cost = this.calculateUpgradeCost(building.level);
    const ready = building.upgradeProgress >= 100;

    return {
      ready,
      progress: building.upgradeProgress,
      cost,
    };
  }

  static async upgradeBuilding(buildingId: string): Promise<Building> {
    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    if (building.level >= 10) {
      throw createError('建筑已达最高等级', 400, 'MAX_LEVEL_REACHED');
    }

    if (building.upgradeProgress < 100) {
      throw createError('升级进度不足', 400, 'INSUFFICIENT_PROGRESS');
    }

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    if (building.lastUpgradeAt && building.lastUpgradeAt > oneDayAgo) {
      throw createError('升级冷却中，请24小时后再试', 400, 'UPGRADE_COOLDOWN');
    }

    const updatedBuilding = await building.update({
      level: building.level + 1,
      upgradeProgress: 0,
      lastUpgradeAt: now,
    });

    await this.updateSectBuildingBonus(updatedBuilding.sectId);

    return updatedBuilding;
  }

  static calculateUpgradeCost(currentLevel: number): UpgradeCost {
    if (currentLevel < 1 || currentLevel >= 10) {
      throw createError('无效的建筑等级', 400, 'INVALID_LEVEL');
    }
    return calculateBuildingUpgradeCost(currentLevel);
  }

  static getBuildingEffect(buildingType: BuildingType, level: number): BuildingEffect {
    if (level < 1 || level > 10) {
      throw createError('无效的建筑等级', 400, 'INVALID_LEVEL');
    }

    const name = BUILDING_NAMES[buildingType];
    const description = BUILDING_EFFECTS[buildingType];
    const bonus: Record<string, number> = {};

    switch (buildingType) {
      case BuildingType.TRAINING_ROOM:
        bonus.attackBonus = level * 2;
        bonus.defenseBonus = level * 1.5;
        bonus.cultivationSpeedBonus = level * 0.1;
        break;
      case BuildingType.SUTRA_PAVILION:
        bonus.successRateBonus = level * 0.02;
        bonus.comprehensionBonus = level * 2;
        break;
      case BuildingType.ALCHEMY_LAB:
        bonus.hpBonus = level * 15;
        bonus.pillQualityBonus = level * 0.05;
        bonus.pillYieldBonus = level * 0.1;
        break;
      case BuildingType.ARENA:
        bonus.speedBonus = level * 0.5;
        bonus.criticalBonus = level * 0.2;
        bonus.expBonus = level * 0.1;
        break;
      default:
        throw createError('无效的建筑类型', 400, 'INVALID_BUILDING_TYPE');
    }

    return {
      type: buildingType,
      name,
      description,
      bonus,
    };
  }

  static async getContributionHistory(
    buildingId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ contributions: BuildingContribution[]; total: number; page: number; pageSize: number }> {
    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    if (page < 1) page = 1;
    if (pageSize < 1 || pageSize > 100) pageSize = 20;

    const offset = (page - 1) * pageSize;

    const { count, rows } = await BuildingContribution.findAndCountAll({
      where: { buildingId },
      include: [
        {
          model: Disciple,
          as: 'disciple',
          attributes: ['id', 'name', 'level'],
        },
      ],
      order: [['contributedAt', 'DESC']],
      limit: pageSize,
      offset,
    });

    return {
      contributions: rows,
      total: count,
      page,
      pageSize,
    };
  }

  static async getTopContributors(
    buildingId: string,
    limit: number = 10
  ): Promise<Array<{ disciple: Disciple; totalSilver: number; totalMaterials: number; totalValue: number }>> {
    const building = await Building.findByPk(buildingId);
    if (!building) {
      throw createError('建筑不存在', 404, 'BUILDING_NOT_FOUND');
    }

    if (limit < 1 || limit > 100) limit = 10;

    const contributions = await BuildingContribution.findAll({
      where: { buildingId },
      attributes: ['discipleId', 'silver', 'materials'],
    });

    const contributorMap = new Map<
      string,
      { discipleId: string; totalSilver: number; totalMaterials: number; totalValue: number }
    >();

    for (const contribution of contributions) {
      const existing = contributorMap.get(contribution.discipleId) || {
        discipleId: contribution.discipleId,
        totalSilver: 0,
        totalMaterials: 0,
        totalValue: 0,
      };

      let materialsValue = 0;
      for (const [, value] of Object.entries(contribution.materials)) {
        materialsValue += value;
      }

      existing.totalSilver += contribution.silver;
      existing.totalMaterials += materialsValue;
      existing.totalValue += contribution.silver + materialsValue;

      contributorMap.set(contribution.discipleId, existing);
    }

    const sortedContributors = Array.from(contributorMap.values()).sort(
      (a, b) => b.totalValue - a.totalValue
    );

    const topContributors = sortedContributors.slice(0, limit);

    const results = [];
    for (const contributor of topContributors) {
      const disciple = await Disciple.findByPk(contributor.discipleId, {
        attributes: ['id', 'name', 'level'],
      });
      if (disciple) {
        results.push({
          disciple,
          totalSilver: contributor.totalSilver,
          totalMaterials: contributor.totalMaterials,
          totalValue: contributor.totalValue,
        });
      }
    }

    return results;
  }

  private static async updateSectBuildingBonus(sectId: string): Promise<void> {
    const buildings = await Building.findAll({ where: { sectId } });
    const bonusData: Record<string, BuildingEffect> = {};

    for (const building of buildings) {
      bonusData[building.type] = this.getBuildingEffect(building.type, building.level);
    }

    await redis.set(`sect:${sectId}:building_bonus`, JSON.stringify(bonusData), 86400);

    const disciples = await Disciple.findAll({ where: { sectId }, attributes: ['id'] });
    for (const disciple of disciples) {
      await redis.del(`disciple:${disciple.id}:stats`);
      await redis.zadd(REDIS_KEYS.LEADERBOARD('power'), 0, disciple.id);
    }
  }
}

export default BuildingService;
