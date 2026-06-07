import { Talent, CombatStats, PowerRadar, SkillType } from '@shared/types';
import { DiscipleSkillAttributes } from '@/models/DiscipleSkill';
import { SkillAttributes } from '@/models/Skill';
import { BuildingAttributes } from '@/models/Building';
import { BuildingType } from '@shared/types';

export const calculateCombatStats = (
  level: number,
  talent: Talent,
  skills: DiscipleSkillAttributes[],
  buildings: BuildingAttributes[]
): CombatStats => {
  const baseAttack = level * 10 + talent.rootBone * 0.5 + talent.comprehension * 0.3;
  const baseDefense = level * 8 + talent.constitution * 0.6 + talent.rootBone * 0.2;
  const baseHp = level * 100 + talent.constitution * 5;
  const baseSpeed = 10 + level * 0.5 + talent.rootBone * 0.1;
  const baseCritical = 5 + talent.luck * 0.2;

  let skillBonusAttack = 0;
  let skillBonusDefense = 0;
  let skillBonusHp = 0;
  let skillBonusSpeed = 0;
  let skillBonusCritical = 0;

  skills.forEach((skill) => {
    const skillPower = (skill.level || 1) * (skill.mastery || 0) * 0.01;
    skillBonusAttack += skillPower * 5;
    skillBonusDefense += skillPower * 3;
    skillBonusHp += skillPower * 20;
    skillBonusSpeed += skillPower * 0.5;
    skillBonusCritical += skillPower * 0.3;
  });

  let buildingBonusAttack = 0;
  let buildingBonusDefense = 0;
  let buildingBonusHp = 0;
  let buildingBonusSpeed = 0;
  let buildingBonusCritical = 0;

  buildings.forEach((building) => {
    const level = building.level || 1;
    switch (building.type) {
      case BuildingType.TRAINING_ROOM:
        buildingBonusAttack += level * 2;
        buildingBonusDefense += level * 1.5;
        break;
      case BuildingType.ARENA:
        buildingBonusSpeed += level * 0.5;
        buildingBonusCritical += level * 0.2;
        break;
      case BuildingType.ALCHEMY_LAB:
        buildingBonusHp += level * 15;
        break;
    }
  });

  const attack = Math.floor(baseAttack + skillBonusAttack + buildingBonusAttack);
  const defense = Math.floor(baseDefense + skillBonusDefense + buildingBonusDefense);
  const maxHp = Math.floor(baseHp + skillBonusHp + buildingBonusHp);
  const speed = Math.floor(baseSpeed + skillBonusSpeed + buildingBonusSpeed);
  const critical = Math.min(100, Math.floor(baseCritical + skillBonusCritical));

  return {
    attack,
    defense,
    hp: maxHp,
    maxHp,
    speed,
    critical,
  };
};

export const calculatePower = (stats: CombatStats): number => {
  return Math.floor(
    stats.attack * 1.5 +
    stats.defense * 1.2 +
    stats.maxHp * 0.1 +
    stats.speed * 2 +
    stats.critical * 3
  );
};

export const calculatePowerRadar = (
  skills: Array<DiscipleSkillAttributes & { skill?: SkillAttributes }>,
  stats: CombatStats
): PowerRadar => {
  let internalPower = 0;
  let fistPower = 0;
  let swordPower = 0;

  skills.forEach((skill) => {
    const power = (skill.level || 1) * (skill.mastery || 0) * 0.1;
    if (skill.skill?.type === SkillType.INTERNAL) {
      internalPower += power;
    } else if (skill.skill?.type === SkillType.FIST) {
      fistPower += power;
    } else if (skill.skill?.type === SkillType.SWORD) {
      swordPower += power;
    }
  });

  const maxRadar = 100;
  return {
    attack: Math.min(maxRadar, Math.floor(stats.attack / 10)),
    defense: Math.min(maxRadar, Math.floor(stats.defense / 10)),
    internal: Math.min(maxRadar, Math.floor(internalPower)),
    sword: Math.min(maxRadar, Math.floor(swordPower)),
    fist: Math.min(maxRadar, Math.floor(fistPower)),
    speed: Math.min(maxRadar, Math.floor(stats.speed * 2)),
  };
};

export const calculateCultivationSuccessRate = (
  discipleTalent: Talent,
  masterLevel: number,
  skillLevel: number,
  buildingBonus: number = 0
): number => {
  const baseRate = 0.6;
  const talentBonus = (discipleTalent.comprehension - 50) * 0.005;
  const masterBonus = (masterLevel - skillLevel) * 0.02;
  const difficultyPenalty = skillLevel * 0.01;

  const rate = baseRate + talentBonus + masterBonus + buildingBonus - difficultyPenalty;
  return Math.max(0.1, Math.min(0.95, rate));
};

export const calculateRecruitmentThreshold = (
  sectReputation: number,
  averagePower: number,
  memberCount: number
): { minTalent: number; minLoyalty: number; minLevel: number } => {
  const reputationFactor = Math.min(1, sectReputation / 10000);
  const powerFactor = Math.min(1, averagePower / 5000);
  const sizeFactor = Math.min(1, memberCount / 50);

  const threshold = (reputationFactor * 0.4 + powerFactor * 0.4 + sizeFactor * 0.2);

  return {
    minTalent: Math.floor(30 + threshold * 60),
    minLoyalty: Math.floor(40 + threshold * 50),
    minLevel: Math.floor(1 + threshold * 20),
  };
};

export const calculateBuildingUpgradeCost = (
  currentLevel: number
): { silver: number; ironOre: number; wood: number; silk: number } => {
  const multiplier = Math.pow(1.5, currentLevel);
  return {
    silver: Math.floor(1000 * multiplier),
    ironOre: Math.floor(50 * multiplier),
    wood: Math.floor(100 * multiplier),
    silk: Math.floor(20 * multiplier),
  };
};

export const calculateWarAdvantage = (
  totalPower: number,
  memberCount: number,
  buildingLevels: number[]
): number => {
  const powerScore = totalPower / 1000;
  const memberScore = memberCount * 2;
  const buildingScore = buildingLevels.reduce((sum, l) => sum + l, 0) * 10;

  return Math.floor(powerScore + memberScore + buildingScore);
};

export const expToNextLevel = (currentLevel: number): number => {
  return Math.floor(100 * Math.pow(1.2, currentLevel - 1));
};
