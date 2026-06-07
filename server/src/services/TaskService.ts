import { Op } from 'sequelize';
import {
  SectTask,
  TaskProgress,
  Disciple,
  Sect,
  User,
  TaskReward,
  TaskLog,
} from '@/models';
import { TaskStatus, TaskType, Position, REDIS_KEYS } from '@shared/types';
import { TASK_BASE_REWARD, TASK_TIMEOUT_HOURS } from '@shared/constants';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { config } from '@/config';

export interface TaskFilters {
  type?: TaskType;
  difficultyMin?: number;
  difficultyMax?: number;
  sectId?: string;
}

export interface TaskData {
  type: TaskType;
  title: string;
  description?: string;
  difficulty: number;
  reward?: Partial<TaskReward>;
  startPosition: Position;
  targetPosition: Position;
}

export class TaskService {
  private static readonly TASK_TIMEOUT = config.game.taskTimeoutHours * 60 * 60 * 1000;

  static async publishTask(
    sectId: string,
    publisherId: string,
    taskData: TaskData
  ): Promise<SectTask> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const publisher = await User.findByPk(publisherId);
    if (!publisher) {
      throw createError('发布者不存在', 404, 'USER_NOT_FOUND');
    }

    if (publisher.sectId !== sectId) {
      throw createError('发布者不属于该门派', 403, 'NOT_SECT_MEMBER');
    }

    if (!Object.values(TaskType).includes(taskData.type)) {
      throw createError('无效的任务类型', 400, 'INVALID_TASK_TYPE');
    }

    if (taskData.difficulty < 1 || taskData.difficulty > 10) {
      throw createError('任务难度必须在1-10之间', 400, 'INVALID_DIFFICULTY');
    }

    const baseReward = TASK_BASE_REWARD[taskData.type];
    const difficultyMultiplier = 1 + (taskData.difficulty - 1) * 0.2;
    const reward: TaskReward = {
      exp: Math.floor((taskData.reward?.exp || baseReward.exp) * difficultyMultiplier),
      contribution: Math.floor((taskData.reward?.contribution || baseReward.contribution) * difficultyMultiplier),
      silver: Math.floor((taskData.reward?.silver || baseReward.silver) * difficultyMultiplier),
    };

    const expiresAt = new Date(Date.now() + this.TASK_TIMEOUT);

    const task = await SectTask.create({
      sectId,
      publisherId,
      type: taskData.type,
      title: taskData.title,
      description: taskData.description,
      difficulty: taskData.difficulty,
      reward,
      startPosition: taskData.startPosition,
      targetPosition: taskData.targetPosition,
      status: TaskStatus.PUBLISHED,
      expiresAt,
    });

    logger.info(`任务发布成功: taskId=${task.id}, sectId=${sectId}, publisherId=${publisherId}`);
    return task;
  }

  static async getAvailableTasks(
    filters: TaskFilters = {},
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ tasks: SectTask[]; total: number; page: number; pageSize: number }> {
    const where: Record<string, unknown> = {
      status: TaskStatus.PUBLISHED,
      expiresAt: { [Op.gt]: new Date() },
    };

    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.difficultyMin !== undefined || filters.difficultyMax !== undefined) {
      const difficultyFilter: Record<string | symbol, number> = {};
      if (filters.difficultyMin !== undefined) {
        difficultyFilter[Op.gte as unknown as string] = filters.difficultyMin;
      }
      if (filters.difficultyMax !== undefined) {
        difficultyFilter[Op.lte as unknown as string] = filters.difficultyMax;
      }
      where.difficulty = difficultyFilter;
    }

    if (filters.sectId) {
      where.sectId = filters.sectId;
    }

    const { count, rows } = await SectTask.findAndCountAll({
      where,
      include: [
        { model: Sect, as: 'sect', attributes: ['id', 'name', 'level'] },
        { model: User, as: 'publisher', attributes: ['id', 'nickname'] },
      ],
      order: [['createdAt', 'DESC']],
      offset: (page - 1) * pageSize,
      limit: pageSize,
    });

    return {
      tasks: rows,
      total: count,
      page,
      pageSize,
    };
  }

  static async acceptTask(taskId: string, discipleId: string): Promise<SectTask> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status !== TaskStatus.PUBLISHED) {
      throw createError('任务不可接取', 400, 'TASK_NOT_AVAILABLE');
    }

    if (task.expiresAt < new Date()) {
      throw createError('任务已过期', 400, 'TASK_EXPIRED');
    }

    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    if (disciple.isDefected) {
      throw createError('叛逃弟子无法接取任务', 403, 'DISCIPLE_DEFECTED');
    }

    const activeProgress = await TaskProgress.findOne({
      where: {
        discipleId,
        '$task.status$': { [Op.in]: [TaskStatus.ACCEPTED, TaskStatus.IN_PROGRESS] },
      },
      include: [{ model: SectTask, as: 'task' }],
    });

    if (activeProgress) {
      throw createError('该弟子已有进行中的任务', 400, 'HAS_ACTIVE_TASK');
    }

    task.status = TaskStatus.ACCEPTED;
    task.acceptedBy = disciple.userId;

    await TaskProgress.create({
      taskId,
      discipleId,
      currentPosition: task.startPosition,
      progress: 0,
      logs: [
        {
          timestamp: new Date(),
          message: `弟子 ${disciple.name} 接取了任务`,
          type: 'info',
        } as TaskLog,
      ],
    });

    await task.save();

    await this.broadcastTaskUpdate(taskId, {
      type: 'accepted',
      discipleId,
      discipleName: disciple.name,
      timestamp: new Date(),
    });

    logger.info(`任务接取成功: taskId=${taskId}, discipleId=${discipleId}`);
    return task;
  }

  static async updateTaskProgress(
    taskId: string,
    discipleId: string,
    newPosition: Position,
    progress: number
  ): Promise<TaskProgress> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status !== TaskStatus.ACCEPTED && task.status !== TaskStatus.IN_PROGRESS) {
      throw createError('任务未在进行中', 400, 'TASK_NOT_IN_PROGRESS');
    }

    if (task.expiresAt < new Date()) {
      await this.failTask(taskId, discipleId, '任务超时');
      throw createError('任务已超时', 400, 'TASK_EXPIRED');
    }

    const taskProgress = await TaskProgress.findOne({
      where: { taskId, discipleId },
    });

    if (!taskProgress) {
      throw createError('任务进度不存在', 404, 'PROGRESS_NOT_FOUND');
    }

    if (progress < 0 || progress > 100) {
      throw createError('进度值必须在0-100之间', 400, 'INVALID_PROGRESS');
    }

    if (newPosition.x < 0 || newPosition.x > 1000 || newPosition.y < 0 || newPosition.y > 1000) {
      throw createError('位置坐标无效', 400, 'INVALID_POSITION');
    }

    const disciple = await Disciple.findByPk(discipleId);
    if (!disciple) {
      throw createError('弟子不存在', 404, 'DISCIPLE_NOT_FOUND');
    }

    taskProgress.currentPosition = newPosition;
    taskProgress.progress = progress;
    taskProgress.lastUpdateAt = new Date();

    const logType = progress >= 100 ? 'success' : progress > taskProgress.progress ? 'info' : 'warning';
    taskProgress.logs = [
      ...taskProgress.logs,
      {
        timestamp: new Date(),
        message: `位置更新: (${newPosition.x}, ${newPosition.y}), 进度: ${progress}%`,
        type: logType,
      } as TaskLog,
    ];

    if (progress > 0 && task.status === TaskStatus.ACCEPTED) {
      task.status = TaskStatus.IN_PROGRESS;
      await task.save();
    }

    await taskProgress.save();
    await disciple.update({ position: newPosition });

    const progressData = {
      taskId,
      discipleId,
      discipleName: disciple.name,
      position: newPosition,
      progress,
      timestamp: new Date(),
    };

    await redis.set(
      REDIS_KEYS.TASK_PROGRESS(taskId),
      JSON.stringify(progressData),
      3600
    );

    await this.broadcastTaskUpdate(taskId, {
      type: 'progress',
      ...progressData,
    });

    return taskProgress;
  }

  static async completeTask(
    taskId: string,
    discipleId: string,
    success: boolean
  ): Promise<{ task: SectTask; rewards?: TaskReward }> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.FAILED) {
      throw createError('任务已结束', 400, 'TASK_ALREADY_FINISHED');
    }

    const taskProgress = await TaskProgress.findOne({
      where: { taskId, discipleId },
      include: [{ model: Disciple, as: 'disciple' }],
    });

    if (!taskProgress) {
      throw createError('任务进度不存在', 404, 'PROGRESS_NOT_FOUND');
    }

    if (success) {
      task.status = TaskStatus.COMPLETED;
      task.completedAt = new Date();

      taskProgress.logs = [
        ...taskProgress.logs,
        {
          timestamp: new Date(),
          message: '任务完成成功',
          type: 'success',
        } as TaskLog,
      ];

      const rewards = await this.distributeRewards(taskId, [discipleId]);

      await this.broadcastTaskUpdate(taskId, {
        type: 'completed',
        discipleId,
        discipleName: taskProgress.disciple?.name,
        success: true,
        rewards,
        timestamp: new Date(),
      });

      logger.info(`任务完成: taskId=${taskId}, discipleId=${discipleId}, success=true`);
      await task.save();
      await taskProgress.save();
      await redis.del(REDIS_KEYS.TASK_PROGRESS(taskId));

      return { task, rewards };
    } else {
      return this.failTask(taskId, discipleId, '任务失败');
    }
  }

  static async failTask(
    taskId: string,
    discipleId: string,
    reason: string
  ): Promise<{ task: SectTask }> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    const taskProgress = await TaskProgress.findOne({
      where: { taskId, discipleId },
      include: [{ model: Disciple, as: 'disciple' }],
    });

    if (!taskProgress) {
      throw createError('任务进度不存在', 404, 'PROGRESS_NOT_FOUND');
    }

    task.status = TaskStatus.FAILED;
    task.completedAt = new Date();

    taskProgress.logs = [
      ...taskProgress.logs,
      {
        timestamp: new Date(),
        message: `任务失败: ${reason}`,
        type: 'danger',
      } as TaskLog,
    ];

    await this.broadcastTaskUpdate(taskId, {
      type: 'failed',
      discipleId,
      discipleName: taskProgress.disciple?.name,
      reason,
      timestamp: new Date(),
    });

    logger.info(`任务失败: taskId=${taskId}, discipleId=${discipleId}, reason=${reason}`);
    await task.save();
    await taskProgress.save();
    await redis.del(REDIS_KEYS.TASK_PROGRESS(taskId));

    return { task };
  }

  static async distributeRewards(
    taskId: string,
    contributorIds: string[]
  ): Promise<TaskReward> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status !== TaskStatus.COMPLETED) {
      throw createError('任务未完成，无法分配奖励', 400, 'TASK_NOT_COMPLETED');
    }

    const progresses = await TaskProgress.findAll({
      where: {
        taskId,
        discipleId: { [Op.in]: contributorIds },
      },
      include: [{ model: Disciple, as: 'disciple' }],
    });

    if (progresses.length === 0) {
      throw createError('没有找到贡献者', 404, 'NO_CONTRIBUTORS');
    }

    const totalProgress = progresses.reduce((sum, p) => sum + p.progress, 0);
    if (totalProgress === 0) {
      throw createError('贡献者进度为0，无法分配奖励', 400, 'ZERO_PROGRESS');
    }

    const rewards: TaskReward = { exp: 0, contribution: 0, silver: 0 };

    for (const progress of progresses) {
      const contributionRatio = progress.progress / totalProgress;
      const discipleReward: TaskReward = {
        exp: Math.floor(task.reward.exp * contributionRatio),
        contribution: Math.floor(task.reward.contribution * contributionRatio),
        silver: Math.floor(task.reward.silver * contributionRatio),
      };

      if (progress.disciple) {
        progress.disciple.exp += discipleReward.exp;
        await progress.disciple.save();

        const user = await User.findByPk(progress.disciple.userId);
        if (user) {
          user.silver += discipleReward.silver;
          await user.save();
        }

        rewards.exp += discipleReward.exp;
        rewards.contribution += discipleReward.contribution;
        rewards.silver += discipleReward.silver;

        logger.info(
          `奖励分配: discipleId=${progress.discipleId}, exp=+${discipleReward.exp}, contribution=+${discipleReward.contribution}, silver=+${discipleReward.silver}`
        );
      }
    }

    return rewards;
  }

  static async cancelTask(taskId: string, userId: string): Promise<SectTask> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status !== TaskStatus.PUBLISHED) {
      throw createError('只能取消已发布但未接取的任务', 400, 'CANNOT_CANCEL');
    }

    if (task.publisherId !== userId) {
      const user = await User.findByPk(userId);
      if (!user || user.sectId !== task.sectId || user.role !== 'master') {
        throw createError('无权限取消该任务', 403, 'PERMISSION_DENIED');
      }
    }

    task.status = TaskStatus.FAILED;
    task.completedAt = new Date();
    await task.save();

    await this.broadcastTaskUpdate(taskId, {
      type: 'cancelled',
      userId,
      timestamp: new Date(),
    });

    logger.info(`任务取消: taskId=${taskId}, userId=${userId}`);
    return task;
  }

  static async getTaskById(taskId: string): Promise<SectTask> {
    const task = await SectTask.findByPk(taskId, {
      include: [
        { model: Sect, as: 'sect', attributes: ['id', 'name', 'level'] },
        { model: User, as: 'publisher', attributes: ['id', 'nickname'] },
        { model: User, as: 'acceptor', attributes: ['id', 'nickname'] },
        {
          model: TaskProgress,
          as: 'progresses',
          include: [{ model: Disciple, as: 'disciple', attributes: ['id', 'name', 'level'] }],
        },
      ],
    });

    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    return task;
  }

  static async getMyTasks(
    discipleId: string,
    status?: TaskStatus
  ): Promise<SectTask[]> {
    const where: Record<string, unknown> = {};
    if (status) {
      where.status = status;
    }

    const progresses = await TaskProgress.findAll({
      where: { discipleId },
      include: [
        {
          model: SectTask,
          as: 'task',
          where,
          include: [
            { model: Sect, as: 'sect', attributes: ['id', 'name'] },
            { model: User, as: 'publisher', attributes: ['id', 'nickname'] },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    return progresses.map((p) => p.task!).filter(Boolean);
  }

  static async getTasksBySect(
    sectId: string,
    filters: { status?: TaskStatus; type?: TaskType } = {}
  ): Promise<SectTask[]> {
    const where: Record<string, unknown> = { sectId };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.type) {
      where.type = filters.type;
    }

    return SectTask.findAll({
      where,
      include: [
        { model: User, as: 'publisher', attributes: ['id', 'nickname'] },
        { model: User, as: 'acceptor', attributes: ['id', 'nickname'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  static async checkTaskExpiration(): Promise<number> {
    const expiredTasks = await SectTask.findAll({
      where: {
        status: { [Op.in]: [TaskStatus.PUBLISHED, TaskStatus.ACCEPTED, TaskStatus.IN_PROGRESS] },
        expiresAt: { [Op.lt]: new Date() },
      },
      include: [
        {
          model: TaskProgress,
          as: 'progresses',
          where: { discipleId: { [Op.ne]: null } },
          required: false,
        },
      ],
    });

    let expiredCount = 0;

    for (const task of expiredTasks) {
      task.status = TaskStatus.EXPIRED;
      task.completedAt = new Date();
      await task.save();

      for (const progress of task.progresses || []) {
        progress.logs = [
          ...progress.logs,
          {
            timestamp: new Date(),
            message: '任务超时自动失败',
            type: 'danger',
          } as TaskLog,
        ];
        await progress.save();
        await redis.del(REDIS_KEYS.TASK_PROGRESS(task.id));
      }

      await this.broadcastTaskUpdate(task.id, {
        type: 'expired',
        taskId: task.id,
        timestamp: new Date(),
      });

      expiredCount++;
      logger.info(`任务过期: taskId=${task.id}`);
    }

    return expiredCount;
  }

  static async startTaskTracking(taskId: string, discipleId: string): Promise<void> {
    const task = await SectTask.findByPk(taskId);
    if (!task) {
      throw createError('任务不存在', 404, 'TASK_NOT_FOUND');
    }

    if (task.status !== TaskStatus.ACCEPTED && task.status !== TaskStatus.IN_PROGRESS) {
      throw createError('任务未在进行中', 400, 'TASK_NOT_IN_PROGRESS');
    }

    const progress = await TaskProgress.findOne({
      where: { taskId, discipleId },
      include: [{ model: Disciple, as: 'disciple' }],
    });

    if (!progress) {
      throw createError('任务进度不存在', 404, 'PROGRESS_NOT_FOUND');
    }

    const trackingData = {
      taskId,
      discipleId,
      discipleName: progress.disciple?.name,
      position: progress.currentPosition,
      progress: progress.progress,
      startTime: new Date(),
      targetPosition: task.targetPosition,
    };

    await redis.set(
      REDIS_KEYS.TASK_PROGRESS(taskId),
      JSON.stringify(trackingData),
      TASK_TIMEOUT_HOURS * 3600
    );

    await this.broadcastTaskUpdate(taskId, {
      type: 'tracking_started',
      ...trackingData,
    });

    logger.info(`开始追踪任务: taskId=${taskId}, discipleId=${discipleId}`);
  }

  private static async broadcastTaskUpdate(taskId: string, data: Record<string, unknown>): Promise<void> {
    try {
      const channel = `task:${taskId}:updates`;
      await redis.publish(channel, JSON.stringify(data));
    } catch (error) {
      logger.error('广播任务更新失败:', error);
    }
  }
}

export default TaskService;
