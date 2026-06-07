import { calculatePower, calculateCultivationSuccessRate, calculateRecruitmentThreshold, calculateBuildingUpgradeCost, calculateWarAdvantage, expToNextLevel, calculateCombatStats, calculatePowerRadar } from '@/utils/gameLogic';
import { Talent, CombatStats, PowerRadar, BuildingType } from '@shared/types';
import { BuildingAttributes } from '@/models/Building';
import { DiscipleSkillAttributes } from '@/models/DiscipleSkill';

describe('gameLogic', () => {
  const mockTalent: Talent = {
    rootBone: 80,
    comprehension: 75,
    constitution: 70,
    luck: 65,
  };

  const mockSkills: DiscipleSkillAttributes[] = [
    { id: '1', discipleId: 'd1', skillId: 's1', level: 5, exp: 500, mastery: 80, skill: { type: 'internal' } as any },
    { id: '2', discipleId: 'd1', skillId: 's2', level: 3, exp: 300, mastery: 60, skill: { type: 'sword' } as any },
  ];

  const mockBuildings: BuildingAttributes[] = [
    { id: 'b1', sectId: 'sect1', type: BuildingType.TRAINING_ROOM, level: 5, totalContribution: 5000, upgradeProgress: 0 },
    { id: 'b2', sectId: 'sect1', type: BuildingType.ARENA, level: 3, totalContribution: 3000, upgradeProgress: 0 },
    { id: 'b3', sectId: 'sect1', type: BuildingType.ALCHEMY_LAB, level: 4, totalContribution: 4000, upgradeProgress: 0 },
  ];

  describe('calculateCombatStats', () => {
    it('should calculate correct combat stats for level 10 disciple', () => {
      const stats = calculateCombatStats(10, mockTalent, mockSkills, mockBuildings);

      expect(stats.attack).toBeGreaterThan(0);
      expect(stats.defense).toBeGreaterThan(0);
      expect(stats.maxHp).toBeGreaterThan(0);
      expect(stats.speed).toBeGreaterThan(0);
      expect(stats.critical).toBeGreaterThan(0);
      expect(stats.hp).toBe(stats.maxHp);
      expect(typeof stats.attack).toBe('number');
      expect(Number.isInteger(stats.attack)).toBe(true);
    });

    it('should return higher stats for higher level', () => {
      const statsLow = calculateCombatStats(1, mockTalent, [], []);
      const statsHigh = calculateCombatStats(100, mockTalent, [], []);

      expect(statsHigh.attack).toBeGreaterThan(statsLow.attack);
      expect(statsHigh.defense).toBeGreaterThan(statsLow.defense);
      expect(statsHigh.maxHp).toBeGreaterThan(statsLow.maxHp);
    });

    it('should include building bonuses', () => {
      const statsWithoutBuildings = calculateCombatStats(10, mockTalent, mockSkills, []);
      const statsWithBuildings = calculateCombatStats(10, mockTalent, mockSkills, mockBuildings);

      expect(statsWithBuildings.attack).toBeGreaterThan(statsWithoutBuildings.attack);
      expect(statsWithBuildings.maxHp).toBeGreaterThan(statsWithoutBuildings.maxHp);
    });
  });

  describe('calculatePower', () => {
    it('should calculate power correctly', () => {
      const stats: CombatStats = {
        attack: 100,
        defense: 80,
        hp: 1000,
        maxHp: 1000,
        speed: 20,
        critical: 15,
      };

      const power = calculatePower(stats);
      const expected = Math.floor(100 * 1.5 + 80 * 1.2 + 1000 * 0.1 + 20 * 2 + 15 * 3);

      expect(power).toBe(expected);
      expect(power).toBeGreaterThan(0);
    });
  });

  describe('calculatePowerRadar', () => {
    it('should calculate radar values within 0-100 range', () => {
      const stats: CombatStats = {
        attack: 500,
        defense: 400,
        hp: 5000,
        maxHp: 5000,
        speed: 50,
        critical: 25,
      };

      const radar = calculatePowerRadar(mockSkills, stats);

      expect(radar.attack).toBeLessThanOrEqual(100);
      expect(radar.attack).toBeGreaterThanOrEqual(0);
      expect(radar.defense).toBeLessThanOrEqual(100);
      expect(radar.internal).toBeLessThanOrEqual(100);
      expect(radar.sword).toBeLessThanOrEqual(100);
      expect(radar.fist).toBeLessThanOrEqual(100);
      expect(radar.speed).toBeLessThanOrEqual(100);
    });

    it('should have zero fist power without fist skills', () => {
      const stats: CombatStats = { attack: 100, defense: 80, hp: 1000, maxHp: 1000, speed: 20, critical: 10 };
      const radar = calculatePowerRadar(mockSkills, stats);

      expect(radar.fist).toBe(0);
      expect(radar.internal).toBeGreaterThan(0);
      expect(radar.sword).toBeGreaterThan(0);
    });
  });

  describe('calculateCultivationSuccessRate', () => {
    it('should return rate between 0.1 and 0.95', () => {
      const rate = calculateCultivationSuccessRate(mockTalent, 10, 5, 0.1);
      expect(rate).toBeGreaterThanOrEqual(0.1);
      expect(rate).toBeLessThanOrEqual(0.95);
    });

    it('should be higher with higher comprehension', () => {
      const lowTalent: Talent = { ...mockTalent, comprehension: 30 };
      const highTalent: Talent = { ...mockTalent, comprehension: 90 };

      const lowRate = calculateCultivationSuccessRate(lowTalent, 10, 5);
      const highRate = calculateCultivationSuccessRate(highTalent, 10, 5);

      expect(highRate).toBeGreaterThan(lowRate);
    });

    it('should be higher with higher master level', () => {
      const lowMaster = calculateCultivationSuccessRate(mockTalent, 5, 10);
      const highMaster = calculateCultivationSuccessRate(mockTalent, 20, 10);

      expect(highMaster).toBeGreaterThan(lowMaster);
    });

    it('should be lower for higher skill level', () => {
      const lowSkill = calculateCultivationSuccessRate(mockTalent, 10, 1);
      const highSkill = calculateCultivationSuccessRate(mockTalent, 10, 10);

      expect(lowSkill).toBeGreaterThan(highSkill);
    });

    it('should include building bonus', () => {
      const withoutBonus = calculateCultivationSuccessRate(mockTalent, 10, 5, 0);
      const withBonus = calculateCultivationSuccessRate(mockTalent, 10, 5, 0.2);

      expect(withBonus).toBeGreaterThan(withoutBonus);
    });
  });

  describe('calculateRecruitmentThreshold', () => {
    it('should return reasonable thresholds', () => {
      const threshold = calculateRecruitmentThreshold(5000, 2000, 30);

      expect(threshold.minTalent).toBeGreaterThanOrEqual(30);
      expect(threshold.minTalent).toBeLessThanOrEqual(90);
      expect(threshold.minLoyalty).toBeGreaterThanOrEqual(40);
      expect(threshold.minLoyalty).toBeLessThanOrEqual(90);
      expect(threshold.minLevel).toBeGreaterThanOrEqual(1);
      expect(threshold.minLevel).toBeLessThanOrEqual(21);
    });

    it('should increase with reputation', () => {
      const low = calculateRecruitmentThreshold(1000, 1000, 10);
      const high = calculateRecruitmentThreshold(10000, 1000, 10);

      expect(high.minTalent).toBeGreaterThan(low.minTalent);
      expect(high.minLoyalty).toBeGreaterThan(low.minLoyalty);
    });
  });

  describe('calculateBuildingUpgradeCost', () => {
    it('should increase exponentially with level', () => {
      const cost1 = calculateBuildingUpgradeCost(1);
      const cost5 = calculateBuildingUpgradeCost(5);
      const cost10 = calculateBuildingUpgradeCost(10);

      expect(cost5.silver).toBeGreaterThan(cost1.silver);
      expect(cost10.silver).toBeGreaterThan(cost5.silver);
      expect(cost10.ironOre).toBeGreaterThan(cost5.ironOre);
    });

    it('should have correct base cost for level 1', () => {
      const cost = calculateBuildingUpgradeCost(1);

      expect(cost.silver).toBe(1500);
      expect(cost.ironOre).toBe(75);
      expect(cost.wood).toBe(150);
      expect(cost.silk).toBe(30);
    });
  });

  describe('calculateWarAdvantage', () => {
    it('should calculate advantage correctly', () => {
      const advantage = calculateWarAdvantage(10000, 50, [5, 5, 5, 5]);

      expect(advantage).toBe(10 + 100 + 200);
      expect(advantage).toBe(310);
    });

    it('should be higher with more power and members', () => {
      const low = calculateWarAdvantage(1000, 10, [1, 1, 1, 1]);
      const high = calculateWarAdvantage(10000, 100, [10, 10, 10, 10]);

      expect(high).toBeGreaterThan(low);
    });
  });

  describe('expToNextLevel', () => {
    it('should increase exponentially', () => {
      const exp1 = expToNextLevel(1);
      const exp10 = expToNextLevel(10);
      const exp50 = expToNextLevel(50);

      expect(exp1).toBe(100);
      expect(exp10).toBeGreaterThan(exp1);
      expect(exp50).toBeGreaterThan(exp10);
    });

    it('should return integer values', () => {
      for (let i = 1; i <= 100; i++) {
        const exp = expToNextLevel(i);
        expect(Number.isInteger(exp)).toBe(true);
        expect(exp).toBeGreaterThan(0);
      }
    });
  });
});
