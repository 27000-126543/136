import { Router } from 'express';
import Joi from 'joi';
import { asyncHandler } from '@/middleware/errorHandler';
import { validateBody, validateParams, validateQuery } from '@/middleware/validation';
import { authenticate, requireSectMembership, requireSectMaster, requireSectElderOrMaster } from '@/middleware/auth';
import { SectService, DiscipleService } from '@/services';

const router = Router();

const createSectSchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  description: Joi.string().max(500).optional(),
  purpose: Joi.string().valid('justice', 'neutral', 'evil', 'medical', 'merchant').required(),
  style: Joi.string().valid('shaolin', 'wudang', 'emei', 'huashan', 'kunlun', 'tangmen', 'mingjiao', 'shaolin_temple').required(),
});

const updateSectSchema = Joi.object({
  name: Joi.string().min(2).max(50).optional(),
  description: Joi.string().max(500).optional(),
  purpose: Joi.string().valid('justice', 'neutral', 'evil', 'medical', 'merchant').optional(),
  style: Joi.string().valid('shaolin', 'wudang', 'emei', 'huashan', 'kunlun', 'tangmen', 'mingjiao', 'shaolin_temple').optional(),
});

const joinSectSchema = Joi.object({
  sectId: Joi.string().uuid().required(),
});

const recruitDiscipleSchema = Joi.object({
  name: Joi.string().min(2).max(20).optional(),
  talent: Joi.object({
    rootBone: Joi.number().min(0).max(100).optional(),
    comprehension: Joi.number().min(0).max(100).optional(),
    constitution: Joi.number().min(0).max(100).optional(),
    luck: Joi.number().min(0).max(100).optional(),
  }).optional(),
  loyalty: Joi.number().min(0).max(100).optional(),
});

const changeRoleSchema = Joi.object({
  memberId: Joi.string().uuid().required(),
  newRole: Joi.string().valid('master', 'elder', 'disciple').required(),
});

const sectIdParamSchema = Joi.object({
  sectId: Joi.string().uuid().required(),
});

const discipleIdParamSchema = Joi.object({
  discipleId: Joi.string().uuid().required(),
});

const listSectsSchema = Joi.object({
  page: Joi.number().min(1).default(1),
  pageSize: Joi.number().min(1).max(100).default(20),
  purpose: Joi.string().valid('justice', 'neutral', 'evil', 'medical', 'merchant').optional(),
  style: Joi.string().valid('shaolin', 'wudang', 'emei', 'huashan', 'kunlun', 'tangmen', 'mingjiao', 'shaolin_temple').optional(),
  sortBy: Joi.string().valid('reputation', 'totalPower', 'memberCount', 'createdAt').default('reputation'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
});

router.post(
  '/create',
  authenticate,
  validateBody(createSectSchema),
  asyncHandler(async (req, res) => {
    const sect = await SectService.createSect(
      req.user!.userId,
      req.body.name,
      req.body.description,
      req.body.purpose,
      req.body.style
    );
    res.status(201).json({ data: sect, message: '门派创建成功' });
  })
);

router.post(
  '/join',
  authenticate,
  validateBody(joinSectSchema),
  asyncHandler(async (req, res) => {
    const result = await SectService.joinSect(req.user!.userId, req.body.sectId);
    res.json({ data: result, message: '加入门派成功' });
  })
);

router.post(
  '/leave',
  authenticate,
  requireSectMembership,
  asyncHandler(async (req, res) => {
    await SectService.leaveSect(req.user!.userId, req.user!.sectId!);
    res.json({ message: '离开门派成功' });
  })
);

router.get(
  '/list',
  validateQuery(listSectsSchema),
  asyncHandler(async (req, res) => {
    const result = await SectService.listSects(
      Number(req.query.page),
      Number(req.query.pageSize),
      {
        purpose: req.query.purpose as string,
        style: req.query.style as string,
      }
    );
    res.json({ data: result });
  })
);

router.get(
  '/my-sect',
  authenticate,
  requireSectMembership,
  asyncHandler(async (req, res) => {
    const sect = await SectService.getSectById(req.user!.sectId!, true);
    res.json({ data: sect });
  })
);

router.get(
  '/:sectId',
  validateParams(sectIdParamSchema),
  asyncHandler(async (req, res) => {
    const sect = await SectService.getSectById(req.params.sectId, true);
    res.json({ data: sect });
  })
);

router.put(
  '/:sectId',
  authenticate,
  requireSectMaster,
  validateParams(sectIdParamSchema),
  validateBody(updateSectSchema),
  asyncHandler(async (req, res) => {
    const sect = await SectService.updateSectInfo(req.params.sectId, req.body);
    res.json({ data: sect, message: '门派信息更新成功' });
  })
);

router.post(
  '/disband',
  authenticate,
  requireSectMaster,
  asyncHandler(async (req, res) => {
    await SectService.disbandSect(req.user!.sectId!, req.user!.userId);
    res.json({ message: '门派已解散' });
  })
);

router.get(
  '/:sectId/recruitment-threshold',
  validateParams(sectIdParamSchema),
  asyncHandler(async (req, res) => {
    const threshold = await SectService.getRecruitmentThreshold(req.params.sectId);
    res.json({ data: threshold });
  })
);

router.post(
  '/recruit',
  authenticate,
  requireSectElderOrMaster,
  validateBody(recruitDiscipleSchema),
  asyncHandler(async (req, res) => {
    const disciple = await SectService.recruitDisciple(req.user!.sectId!, {
      name: req.body.name,
      talent: req.body.talent,
      loyalty: req.body.loyalty,
      level: 1,
      exp: 0,
      masterId: req.user!.userId,
      power: 0,
      position: { x: 0, y: 0 },
      isDefected: false,
      leakedSkills: [],
    });
    res.status(201).json({ data: disciple, message: '弟子招收成功' });
  })
);

router.post(
  '/recruit-random',
  authenticate,
  requireSectElderOrMaster,
  asyncHandler(async (req, res) => {
    const disciple = await DiscipleService.generateRandomDisciple(req.user!.sectId!);
    res.status(201).json({ data: disciple, message: '随机弟子生成成功' });
  })
);

router.post(
  '/kick/:discipleId',
  authenticate,
  requireSectMaster,
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    await SectService.kickMember(req.user!.sectId!, req.params.discipleId);
    res.json({ message: '已将弟子逐出师门' });
  })
);

router.post(
  '/change-role',
  authenticate,
  requireSectMaster,
  validateBody(changeRoleSchema),
  asyncHandler(async (req, res) => {
    await SectService.changeMemberRole(
      req.user!.sectId!,
      req.body.memberId,
      req.body.newRole
    );
    res.json({ message: '角色变更成功' });
  })
);

router.get(
  '/:sectId/disciples',
  validateParams(sectIdParamSchema),
  validateQuery(Joi.object({
    page: Joi.number().min(1).default(1),
    pageSize: Joi.number().min(1).max(100).default(20),
    sortBy: Joi.string().valid('level', 'power', 'loyalty', 'joinedAt').default('power'),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  })),
  asyncHandler(async (req, res) => {
    const result = await DiscipleService.getDisciplesBySect(
      req.params.sectId,
      {
        page: Number(req.query.page),
        pageSize: Number(req.query.pageSize),
        sortBy: req.query.sortBy as 'level' | 'power' | 'loyalty' | 'createdAt',
        sortOrder: req.query.sortOrder as 'ASC' | 'DESC',
      }
    );
    res.json({ data: result });
  })
);

router.get(
  '/disciples/:discipleId',
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    const disciple = await DiscipleService.getDiscipleById(req.params.discipleId);
    res.json({ data: disciple });
  })
);

router.post(
  '/disciples/:discipleId/check-defection',
  authenticate,
  requireSectMembership,
  validateParams(discipleIdParamSchema),
  asyncHandler(async (req, res) => {
    const result = await SectService.checkDefection(req.params.discipleId);
    res.json({ data: result });
  })
);

export default router;
