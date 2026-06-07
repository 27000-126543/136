import { Router } from 'express';
import Joi from 'joi';
import { asyncHandler } from '@/middleware/errorHandler';
import { validateBody, validateParams, validateQuery } from '@/middleware/validation';
import { authenticate, requireSectMembership, requireSectElderOrMaster } from '@/middleware/auth';
import { TaskService, WarService } from '@/services';

const router = Router();

const publishTaskSchema = Joi.object({
  type: Joi.string().valid('escort', 'treasure', 'assassination').required(),
  title: Joi.string().min(2).max(100).required(),
  description: Joi.string().max(500).optional(),
  difficulty: Joi.number().min(1).max(10).required(),
  reward: Joi.object({
    exp: Joi.number().min(0).default(0),
    contribution: Joi.number().min(0).default(0),
    silver: Joi.number().min(0).default(0),
  }).required(),
  startPosition: Joi.object({
    x: Joi.number().required(),
    y: Joi.number().required(),
  }).required(),
  targetPosition: Joi.object({
    x: Joi.number().required(),
    y: Joi.number().required(),
  }).required(),
});

const acceptTaskSchema = Joi.object({
  discipleId: Joi.string().uuid().required(),
});

const updateProgressSchema = Joi.object({
  discipleId: Joi.string().uuid().required(),
  newPosition: Joi.object({
    x: Joi.number().required(),
    y: Joi.number().required(),
  }).required(),
  progress: Joi.number().min(0).max(100).required(),
});

const declareWarSchema = Joi.object({
  defenderSectId: Joi.string().uuid().required(),
});

const acceptWarSchema = Joi.object({
  representatives: Joi.array().items(Joi.string().uuid()).min(1).max(10).required(),
});

const taskIdParamSchema = Joi.object({
  taskId: Joi.string().uuid().required(),
});

const warIdParamSchema = Joi.object({
  warId: Joi.string().uuid().required(),
});

const sectIdParamSchema = Joi.object({
  sectId: Joi.string().uuid().required(),
});

const listTasksSchema = Joi.object({
  page: Joi.number().min(1).default(1),
  pageSize: Joi.number().min(1).max(100).default(20),
  type: Joi.string().valid('escort', 'treasure', 'assassination').optional(),
  difficulty: Joi.number().min(1).max(10).optional(),
  status: Joi.string().valid('published', 'accepted', 'in_progress', 'completed', 'failed', 'expired').optional(),
  sortBy: Joi.string().valid('difficulty', 'reward', 'createdAt', 'expiresAt').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
});

const listWarsSchema = Joi.object({
  page: Joi.number().min(1).default(1),
  pageSize: Joi.number().min(1).max(100).default(20),
  status: Joi.string().valid('preparing', 'fighting', 'finished').optional(),
});

router.post(
  '/tasks/publish',
  authenticate,
  requireSectElderOrMaster,
  validateBody(publishTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await TaskService.publishTask(
      req.user!.sectId!,
      req.user!.userId,
      req.body
    );
    res.status(201).json({ data: task, message: '任务发布成功' });
  })
);

router.get(
  '/tasks',
  validateQuery(listTasksSchema),
  asyncHandler(async (req, res) => {
    const result = await TaskService.getAvailableTasks(
      {
        type: req.query.type as string,
        difficulty: req.query.difficulty as number,
        status: req.query.status as string,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as string,
      },
      req.query.page as number,
      req.query.pageSize as number
    );
    res.json({ data: result });
  })
);

router.get(
  '/tasks/my',
  authenticate,
  requireSectMembership,
  validateQuery(Joi.object({
    status: Joi.string().valid('published', 'accepted', 'in_progress', 'completed', 'failed', 'expired').optional(),
  })),
  asyncHandler(async (req, res) => {
    const result = await TaskService.getMyTasks(
      req.user!.userId,
      req.query.status as string
    );
    res.json({ data: result });
  })
);

router.get(
  '/tasks/sect',
  authenticate,
  requireSectMembership,
  validateQuery(Joi.object({
    status: Joi.string().valid('published', 'accepted', 'in_progress', 'completed', 'failed', 'expired').optional(),
    type: Joi.string().valid('escort', 'treasure', 'assassination').optional(),
  })),
  asyncHandler(async (req, res) => {
    const result = await TaskService.getTasksBySect(
      req.user!.sectId!,
      { 
        status: req.query.status as string,
        type: req.query.type as string,
      }
    );
    res.json({ data: result });
  })
);

router.get(
  '/tasks/:taskId',
  validateParams(taskIdParamSchema),
  asyncHandler(async (req, res) => {
    const task = await TaskService.getTaskById(req.params.taskId);
    res.json({ data: task });
  })
);

router.post(
  '/tasks/:taskId/accept',
  authenticate,
  requireSectMembership,
  validateParams(taskIdParamSchema),
  validateBody(acceptTaskSchema),
  asyncHandler(async (req, res) => {
    const result = await TaskService.acceptTask(
      req.params.taskId,
      req.body.discipleId
    );
    res.json({ data: result, message: '任务接取成功' });
  })
);

router.post(
  '/tasks/:taskId/progress',
  authenticate,
  requireSectMembership,
  validateParams(taskIdParamSchema),
  validateBody(updateProgressSchema),
  asyncHandler(async (req, res) => {
    await TaskService.updateTaskProgress(
      req.params.taskId,
      req.body.discipleId,
      req.body.newPosition,
      req.body.progress
    );
    res.json({ message: '进度已更新' });
  })
);

router.post(
  '/tasks/:taskId/complete',
  authenticate,
  requireSectMembership,
  validateParams(taskIdParamSchema),
  validateBody(Joi.object({ discipleId: Joi.string().uuid().required() })),
  asyncHandler(async (req, res) => {
    const result = await TaskService.completeTask(
      req.params.taskId,
      req.body.discipleId,
      true
    );
    res.json({ data: result, message: '任务完成' });
  })
);

router.post(
  '/tasks/:taskId/cancel',
  authenticate,
  requireSectElderOrMaster,
  validateParams(taskIdParamSchema),
  asyncHandler(async (req, res) => {
    await TaskService.cancelTask(req.params.taskId, req.user!.userId);
    res.json({ message: '任务已取消' });
  })
);

router.post(
  '/wars/declare',
  authenticate,
  requireSectMaster,
  validateBody(declareWarSchema),
  asyncHandler(async (req, res) => {
    const war = await WarService.declareWar(
      req.user!.sectId!,
      req.body.defenderSectId,
      req.user!.userId
    );
    res.status(201).json({ data: war, message: '战帖已发出' });
  })
);

router.post(
  '/wars/:warId/accept',
  authenticate,
  requireSectMaster,
  validateParams(warIdParamSchema),
  validateBody(acceptWarSchema),
  asyncHandler(async (req, res) => {
    const war = await WarService.acceptWar(
      req.user!.sectId!,
      req.user!.userId,
      req.body.representatives
    );
    res.json({ data: war, message: '接受挑战' });
  })
);

router.get(
  '/wars/active',
  asyncHandler(async (req, res) => {
    const wars = await WarService.getActiveWars();
    res.json({ data: wars });
  })
);

router.get(
  '/wars/sect/:sectId',
  validateParams(sectIdParamSchema),
  validateQuery(listWarsSchema),
  asyncHandler(async (req, res) => {
    const result = await WarService.getWarsBySect(
      req.params.sectId,
      req.query.status as string,
      req.query.page as number,
      req.query.pageSize as number
    );
    res.json({ data: result });
  })
);

router.get(
  '/wars/:warId',
  validateParams(warIdParamSchema),
  asyncHandler(async (req, res) => {
    const war = await WarService.getWarById(req.params.warId);
    res.json({ data: war });
  })
);

router.post(
  '/wars/:warId/start',
  authenticate,
  requireSectMaster,
  validateParams(warIdParamSchema),
  asyncHandler(async (req, res) => {
    const war = await WarService.startWar(req.params.warId);
    res.json({ data: war, message: '战斗开始！' });
  })
);

router.get(
  '/wars/:warId/report',
  validateParams(warIdParamSchema),
  asyncHandler(async (req, res) => {
    const report = await WarService.generateWarReport(req.params.warId);
    res.json({ data: report });
  })
);

router.post(
  '/wars/invite',
  authenticate,
  requireSectMaster,
  validateBody(Joi.object({
    targetSectId: Joi.string().uuid().required(),
    message: Joi.string().max(200).optional(),
  })),
  asyncHandler(async (req, res) => {
    await WarService.sendWarInvitation(
      req.user!.sectId!,
      req.body.targetSectId,
      req.body.message
    );
    res.json({ message: '战帖已送达' });
  })
);

export default router;
