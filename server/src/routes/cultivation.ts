import { Router } from 'express';
import Joi from 'joi';
import { asyncHandler } from '@/middleware/errorHandler';
import { validateBody, validateParams, validateQuery } from '@/middleware/validation';
import { authenticate, requireSectMembership, requireSectElderOrMaster } from '@/middleware/auth';
import { BuildingService, CultivationService, DiscipleService } from '@/services';
import { SkillType } from '@shared/types';

const router = Router();

const contributeSchema = Joi.object({
  silver: Joi.number().min(1).required(),
  materials: Joi.object({
    ironOre: Joi.number().min(0).default(0),
    wood: Joi.number().min(0).default(0),
    silk: Joi.number().min(0).default(0),
  }).optional(),
});

const createSkillSchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  type: Joi.string().valid('internal', 'fist', 'sword').required(),
  rarity: Joi.string().valid('common', 'uncommon', 'rare', 'epic', 'legendary').required(),
  description: Joi.string().max(500).optional(),
  basePower: Joi.number().min(1).max(1000).required(),
  requiredExp: Joi.number().min(100).default(100),
});

const cultivateSchema = Joi.object({
  skillId: Joi.string().uuid().required(),
  masterId: Joi.string().uuid().optional(),
});

const practiceSchema = Joi.object({
  skillId: Joi.string().uuid().required(),
});

const buildingTypeParamSchema = Joi.object({
  buildingType: Joi.string().valid('training_room', 'sutra_pavilion', 'alchemy_lab', 'arena').required(),
});

const buildingIdParamSchema = Joi.object({
  buildingId: Joi.string().uuid().required(),
});

const discipleIdParamSchema = Joi.object({
  discipleId: Joi.string().uuid().required(),
});

const skillIdParamSchema = Joi.object({
  skillId: Joi.string().uuid().required(),
});

router.get(
  '/buildings',
  authenticate,
  requireSectMembership,
  asyncHandler(async (req, res) => {
    const buildings = await BuildingService.getBuildingsBySect(req.user!.sectId!);
    res.json({ data: buildings });
  })
);

router.get(
  '/buildings/:buildingId',
  authenticate,
  requireSectMembership,
  validateParams(buildingIdParamSchema),
  asyncHandler(async (req, res) => {
    const building = await BuildingService.getBuildingById(req.params.buildingId);
    res.json({ data: building });
  })
);

router.post(
  '/buildings/:buildingId/contribute',
  authenticate,
  requireSectMembership,
  validateParams(buildingIdParamSchema),
  validateBody(contributeSchema),
  asyncHandler(async (req, res) => {
    const result = await BuildingService.contributeToBuilding(
      req.params.buildingId,
      req.user!.userId,
      req.body.silver,
      req.body.materials
    );
    res.json({ data: result, message: '贡献成功' });
  })
);

router.post(
  '/buildings/:buildingId/upgrade',
  authenticate,
  requireSectElderOrMaster,
  validateParams(buildingIdParamSchema),
  asyncHandler(async (req, res) => {
    const building = await BuildingService.upgradeBuilding(req.params.buildingId);
    res.json({ data: building, message: '建筑升级成功' });
  })
);

router.get(
  '/buildings/:buildingId/cost',
  authenticate,
  requireSectMembership,
  validateParams(buildingIdParamSchema),
  asyncHandler(async (req, res) => {
    const building = await BuildingService.getBuildingById(req.params.buildingId);
    const cost = BuildingService.calculateUpgradeCost(building.level || 1);
    res.json({ data: cost });
  })
);

router.get(
  '/buildings/:buildingId/contributions',
  authenticate,
  requireSectMembership,
  validateParams(buildingIdParamSchema),
  validateQuery(Joi.object({
    page: Joi.number().min(1).default(1),
    pageSize: Joi.number().min(1).max(100).default(20),
  })),
  asyncHandler(async (req, res) => {
    const result = await BuildingService.getContributionHistory(
      req.params.buildingId,
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/buildings/:buildingId/top-contributors',
  authenticate,
  requireSectMembership,
  validateParams(buildingIdParamSchema),
  asyncHandler(async (req, res) => {
    const contributors = await BuildingService.getTopContributors(req.params.buildingId, 10);
    res.json({ data: contributors });
  })
);

router.get(
  '/:buildingType/effect',
  authenticate,
  requireSectMembership,
  validateParams(buildingTypeParamSchema),
  asyncHandler(async (req, res) => {
    const buildings = await BuildingService.getBuildingsBySect(req.user!.sectId!);
    const building = buildings.find(b => b.type === req.params.buildingType);
    if (!building) {
      res.status(404).json({ error: '建筑不存在' });
      return;
    }
    const effect = BuildingService.getBuildingEffect(building.type, building.level || 1);
    res.json({ data: { effect, level: building.level } });
  })
);

router.post(
  '/skills/create',
  authenticate,
  requireSectElderOrMaster,
  validateBody(createSkillSchema),
  asyncHandler(async (req, res) => {
    const skill = await CultivationService.createSkill(
      req.user!.sectId!,
      req.user!.userId,
      req.body
    );
    res.status(201).json({ data: skill, message: '功法创建成功' });
  })
);

router.get(
  '/skills',
  authenticate,
  requireSectMembership,
  validateQuery(Joi.object({
    type: Joi.string().valid('internal', 'fist', 'sword').optional(),
  })),
  asyncHandler(async (req, res) => {
    const skills = await CultivationService.getAvailableSkills(
      req.user!.sectId!,
      req.query.type as SkillType
    );
    res.json({ data: skills });
  })
);

router.get(
  '/disciples/:discipleId/skills',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    const skills = await DiscipleService.getDiscipleSkills(req.params.discipleId);
    res.json({ data: skills });
  })
);

router.post(
  '/disciples/:discipleId/skills/:skillId/learn',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  validateParams(skillIdParamSchema),
  asyncHandler(async (req, res) => {
    const result = await CultivationService.learnSkill(
      req.params.discipleId,
      req.params.skillId
    );
    res.json({ data: result, message: '功法学习成功' });
  })
);

router.post(
  '/disciples/:discipleId/cultivate',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  validateBody(cultivateSchema),
  asyncHandler(async (req, res) => {
    const result = await CultivationService.startCultivation(
      req.params.discipleId,
      req.body.skillId,
      req.body.masterId
    );
    res.json({ data: result, message: '开始修炼' });
  })
);

router.post(
  '/disciples/:discipleId/cultivate/complete',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  validateBody(Joi.object({ skillId: Joi.string().uuid().required() })),
  asyncHandler(async (req, res) => {
    const result = await CultivationService.completeCultivation(
      req.params.discipleId,
      req.body.skillId
    );
    res.json({ data: result, message: result.success ? '修炼成功' : '修炼失败' });
  })
);

router.post(
  '/disciples/:discipleId/practice',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  validateBody(practiceSchema),
  asyncHandler(async (req, res) => {
    const result = await CultivationService.practiceSkill(
      req.params.discipleId,
      req.body.skillId
    );
    res.json({ data: result, message: '练习完成' });
  })
);

router.get(
  '/disciples/:discipleId/stats',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    const stats = await CultivationService.calculateCombatStats(req.params.discipleId);
    res.json({ data: stats });
  })
);

router.get(
  '/disciples/:discipleId/power',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    const power = await CultivationService.updateDisciplePower(req.params.discipleId);
    res.json({ data: { power } });
  })
);

export default router;
