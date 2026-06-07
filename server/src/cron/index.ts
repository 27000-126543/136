import cron from 'node-cron';
import { logger } from '@/config/logger';
import { TaskService, ReportService, LeaderboardService } from '@/services';

export class CronScheduler {
  private tasks: Map<string, cron.ScheduledTask> = new Map();

  start(): void {
    this.scheduleTaskExpirationCheck();
    this.scheduleWeeklyReports();
    this.scheduleLeaderboardRefresh();
    this.scheduleLoyaltyDecay();

    logger.info('Cron scheduler started');
  }

  stop(): void {
    this.tasks.forEach((task) => task.stop());
    this.tasks.clear();
    logger.info('Cron scheduler stopped');
  }

  private scheduleTaskExpirationCheck(): void {
    const task = cron.schedule('0 * * * *', async () => {
      logger.debug('Running task expiration check...');
      try {
        await TaskService.checkTaskExpiration();
      } catch (error) {
        logger.error('Task expiration check failed:', error);
      }
    });

    this.tasks.set('taskExpiration', task);
    logger.info('Task expiration check scheduled: every hour');
  }

  private scheduleWeeklyReports(): void {
    const task = cron.schedule('0 0 * * 1', async () => {
      logger.info('Generating weekly reports for all sects...');
      try {
        await ReportService.scheduleWeeklyReports();
      } catch (error) {
        logger.error('Weekly reports generation failed:', error);
      }
    });

    this.tasks.set('weeklyReports', task);
    logger.info('Weekly reports scheduled: every Monday at 00:00');
  }

  private scheduleLeaderboardRefresh(): void {
    const task = cron.schedule('*/5 * * * *', async () => {
      logger.debug('Refreshing leaderboards...');
      try {
        await LeaderboardService.refreshAllLeaderboards();
      } catch (error) {
        logger.error('Leaderboard refresh failed:', error);
      }
    });

    this.tasks.set('leaderboardRefresh', task);
    logger.info('Leaderboard refresh scheduled: every 5 minutes');
  }

  private scheduleLoyaltyDecay(): void {
    const task = cron.schedule('0 0 * * *', async () => {
      logger.debug('Running daily loyalty decay...');
      try {
        await this.runLoyaltyDecay();
      } catch (error) {
        logger.error('Loyalty decay failed:', error);
      }
    });

    this.tasks.set('loyaltyDecay', task);
    logger.info('Loyalty decay scheduled: every day at 00:00');
  }

  private async runLoyaltyDecay(): Promise<void> {
    const { Op } = await import('sequelize');
    const { Disciple } = await import('@/models');
    const { SectService } = await import('@/services');
    const { LOYALTY_DECAY_RATE } = await import('@shared/constants');

    const disciples = await Disciple.findAll({
      where: {
        loyalty: { [Op.gt]: 0 },
        sectId: { [Op.ne]: null },
        isDefected: false,
      },
    });

    for (const disciple of disciples) {
      const newLoyalty = Math.max(0, (disciple.loyalty || 50) - LOYALTY_DECAY_RATE);
      await disciple.update({ loyalty: newLoyalty });

      if (newLoyalty < 20) {
        await SectService.checkDefection(disciple.id);
      }
    }

    logger.info(`Loyalty decay completed for ${disciples.length} disciples`);
  }
}

export const cronScheduler = new CronScheduler();
