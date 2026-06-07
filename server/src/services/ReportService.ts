import { Op, fn, col, literal } from 'sequelize';
import { ChartJSNodeCanvas } from 'chartjs-node-canvas';
import PdfPrinter from 'pdfmake';
import cron from 'node-cron';
import {
  WeeklyReport,
  Sect,
  Disciple,
  Building,
  BuildingContribution,
  SectTask,
  DiscipleSkill,
} from '@/models';
import type {
  WeeklyReportCreationAttributes,
  DiscipleGrowthEntry,
  BuildingContributionEntry,
  TaskRevenueEntry,
} from '@/models';
import { createError } from '@/middleware/errorHandler';
import { logger } from '@/config/logger';
import { sequelize } from '@/config/database';
import { eventEmitter } from '@/utils/eventEmitter';
import { PowerRadar, SkillType, TaskStatus } from '@shared/types';
import { BUILDING_NAMES } from '@shared/constants';

export enum ReportEvents {
  WEEKLY_REPORT_GENERATED = 'report:weekly_generated',
  REPORT_EXPORTED = 'report:exported',
  SUMMARY_GENERATED = 'report:summary_generated',
}

export class ReportService {
  private static readonly CHART_WIDTH = 800;
  private static readonly CHART_HEIGHT = 400;
  private static readonly TOP_CONTRIBUTORS_LIMIT = 5;
  private static readonly WEEKLY_REPORT_EXPIRY_DAYS = 90;

  private static chartJSNodeCanvas: ChartJSNodeCanvas | null = null;
  private static pdfPrinter: PdfPrinter | null = null;
  private static cronTask: cron.ScheduledTask | null = null;

  private static getChartCanvas(): ChartJSNodeCanvas {
    if (!this.chartJSNodeCanvas) {
      this.chartJSNodeCanvas = new ChartJSNodeCanvas({
        width: this.CHART_WIDTH,
        height: this.CHART_HEIGHT,
        backgroundColour: '#ffffff',
      });
    }
    return this.chartJSNodeCanvas;
  }

  private static getPdfPrinter(): PdfPrinter {
    if (!this.pdfPrinter) {
      const fonts = {
        Roboto: {
          normal: 'Helvetica',
          bold: 'Helvetica-Bold',
          italics: 'Helvetica-Oblique',
          bolditalics: 'Helvetica-BoldOblique',
        },
      };
      this.pdfPrinter = new PdfPrinter(fonts);
    }
    return this.pdfPrinter;
  }

  static async generateWeeklyReport(sectId: string): Promise<WeeklyReport> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const existingReport = await WeeklyReport.findOne({
      where: {
        sectId,
        weekStart,
        weekEnd,
      },
    });

    if (existingReport) {
      return existingReport;
    }

    const [discipleGrowth, buildingContribution, taskRevenue, powerRadar] = await Promise.all([
      this.calculateDiscipleGrowth(sectId, weekStart, weekEnd),
      this.calculateBuildingContribution(sectId, weekStart, weekEnd),
      this.calculateTaskRevenue(sectId, weekStart, weekEnd),
      this.calculatePowerRadar(sectId),
    ]);

    const summary = this.generateSectSummary(sect, discipleGrowth, buildingContribution, taskRevenue, powerRadar);

    const reportData: WeeklyReportCreationAttributes = {
      sectId,
      weekStart,
      weekEnd,
      discipleGrowth,
      buildingContribution,
      taskRevenue,
      powerRadar,
      summary,
    };

    const report = await WeeklyReport.create(reportData);

    eventEmitter.emitToSect(sectId, ReportEvents.WEEKLY_REPORT_GENERATED, {
      reportId: report.id,
      weekStart,
      weekEnd,
      sectName: sect.name,
    });

    return report;
  }

  static async calculateDiscipleGrowth(
    sectId: string,
    weekStart: Date,
    weekEnd: Date
  ): Promise<DiscipleGrowthEntry[]> {
    const growthData: DiscipleGrowthEntry[] = [];
    const currentDate = new Date(weekStart);

    while (currentDate <= weekEnd) {
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);

      const count = await Disciple.count({
        where: {
          sectId,
          isDefected: false,
          joinedAt: { [Op.lte]: dayEnd },
        },
      });

      growthData.push({
        date: currentDate.toISOString().split('T')[0],
        count,
      });

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return growthData;
  }

  static async calculateBuildingContribution(
    sectId: string,
    weekStart: Date,
    weekEnd: Date
  ): Promise<BuildingContributionEntry[]> {
    const buildings = await Building.findAll({
      where: { sectId },
      attributes: ['id', 'type', 'level'],
    });

    const contributionEntries: BuildingContributionEntry[] = [];

    for (const building of buildings) {
      const contributions = await BuildingContribution.findAll({
        where: {
          buildingId: building.id,
          contributedAt: { [Op.between]: [weekStart, weekEnd] },
        },
        attributes: [
          'discipleId',
          [fn('SUM', col('silver')), 'totalSilver'],
        ],
        include: [
          {
            association: 'disciple',
            attributes: ['id', 'name'],
          },
        ],
        group: ['discipleId', 'disciple.id', 'disciple.name'],
        order: [[literal('"totalSilver"'), 'DESC']],
        limit: this.TOP_CONTRIBUTORS_LIMIT,
      });

      const totalContribution = await BuildingContribution.sum('silver', {
        where: {
          buildingId: building.id,
          contributedAt: { [Op.between]: [weekStart, weekEnd] },
        },
      });

      contributionEntries.push({
        type: building.type,
        level: building.level,
        totalContribution: Number(totalContribution) || 0,
        topContributors: contributions.map((c: any) => ({
          discipleId: c.discipleId,
          discipleName: c.disciple?.name || '未知',
          amount: Number(c.getDataValue('totalSilver')) || 0,
        })),
      });
    }

    return contributionEntries.sort((a, b) => b.totalContribution - a.totalContribution);
  }

  static async calculateTaskRevenue(
    sectId: string,
    weekStart: Date,
    weekEnd: Date
  ): Promise<TaskRevenueEntry[]> {
    const revenueData: TaskRevenueEntry[] = [];
    const currentDate = new Date(weekStart);

    const tasks = await SectTask.findAll({
      where: {
        sectId,
        status: TaskStatus.COMPLETED,
        completedAt: { [Op.between]: [weekStart, weekEnd] },
      },
      attributes: ['completedAt', 'reward'],
    });

    while (currentDate <= weekEnd) {
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);

      const dayTasks = tasks.filter(
        (t) => t.completedAt && t.completedAt >= dayStart && t.completedAt <= dayEnd
      );

      const dayRevenue = dayTasks.reduce(
        (acc, task) => ({
          exp: acc.exp + (task.reward.exp || 0),
          contribution: acc.contribution + (task.reward.contribution || 0),
          silver: acc.silver + (task.reward.silver || 0),
        }),
        { exp: 0, contribution: 0, silver: 0 }
      );

      revenueData.push({
        date: currentDate.toISOString().split('T')[0],
        exp: dayRevenue.exp,
        contribution: dayRevenue.contribution,
        silver: dayRevenue.silver,
      });

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return revenueData;
  }

  static async calculatePowerRadar(sectId: string): Promise<PowerRadar> {
    const disciples = await Disciple.findAll({
      where: { sectId, isDefected: false },
      include: [
        {
          association: 'skills',
          include: [{ association: 'skill' }],
        },
      ],
    });

    if (disciples.length === 0) {
      return {
        attack: 0,
        defense: 0,
        internal: 0,
        sword: 0,
        fist: 0,
        speed: 0,
      };
    }

    let totalAttack = 0;
    let totalDefense = 0;
    let totalInternal = 0;
    let totalSword = 0;
    let totalFist = 0;
    let totalSpeed = 0;

    for (const disciple of disciples) {
      const basePower = disciple.power || 0;
      const talentBonus = (disciple.talent.rootBone + disciple.talent.comprehension) / 200;

      totalAttack += Math.floor(basePower * (1 + talentBonus) * 0.2);
      totalDefense += Math.floor(basePower * (disciple.talent.constitution / 100) * 0.2);
      totalSpeed += Math.floor(basePower * (disciple.talent.luck / 100) * 0.2);

      const skills = disciple.skills || [];
      for (const ds of skills) {
        if (!ds.skill) continue;

        const skillPower = Math.floor((ds.mastery / 100) * basePower * 0.3);

        switch (ds.skill.type) {
          case SkillType.INTERNAL:
            totalInternal += skillPower;
            totalAttack += Math.floor(skillPower * 0.5);
            totalDefense += Math.floor(skillPower * 0.5);
            break;
          case SkillType.SWORD:
            totalSword += skillPower;
            totalAttack += skillPower;
            break;
          case SkillType.FIST:
            totalFist += skillPower;
            totalAttack += Math.floor(skillPower * 0.8);
            totalDefense += Math.floor(skillPower * 0.2);
            break;
        }
      }
    }

    const maxValue = Math.max(totalAttack, totalDefense, totalInternal, totalSword, totalFist, totalSpeed, 1);
    const normalize = (value: number): number => Math.floor((value / maxValue) * 100);

    return {
      attack: normalize(totalAttack),
      defense: normalize(totalDefense),
      internal: normalize(totalInternal),
      sword: normalize(totalSword),
      fist: normalize(totalFist),
      speed: normalize(totalSpeed),
    };
  }

  static async getWeeklyReports(
    sectId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ rows: WeeklyReport[]; count: number }> {
    const sect = await Sect.findByPk(sectId);
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    const { rows, count } = await WeeklyReport.findAndCountAll({
      where: { sectId },
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [['weekStart', 'DESC']],
    });

    return { rows, count };
  }

  static async getReportById(reportId: string): Promise<WeeklyReport | null> {
    return WeeklyReport.findByPk(reportId, {
      include: [
        { association: 'sect', attributes: ['id', 'name', 'level'] },
      ],
    });
  }

  static async exportReportToPDF(reportId: string): Promise<Buffer> {
    const report = await this.getReportById(reportId);
    if (!report) {
      throw createError('报告不存在', 404, 'REPORT_NOT_FOUND');
    }

    const sect = report.sect;
    if (!sect) {
      throw createError('门派不存在', 404, 'SECT_NOT_FOUND');
    }

    try {
      const [radarImage, growthImage, revenueImage, contributionImage] = await Promise.all([
        this.generateRadarChartImage(report.powerRadar),
        this.generateLineChartImage(
          report.discipleGrowth.map((d) => ({ label: d.date, value: d.count })),
          '弟子成长曲线'
        ),
        this.generateLineChartImage(
          report.taskRevenue.map((d) => ({ label: d.date, value: d.silver })),
          '任务收益（银两）'
        ),
        this.generateBarChartImage(
          report.buildingContribution.map((b) => ({
            label: BUILDING_NAMES[b.type] || b.type,
            value: b.totalContribution,
          })),
          '建筑贡献排名'
        ),
      ]);

      const docDefinition = this.createPdfDocumentDefinition(
        report,
        sect.name,
        radarImage,
        growthImage,
        revenueImage,
        contributionImage
      );

      const pdfDoc = this.getPdfPrinter().createPdfKitDocument(docDefinition);
      const chunks: Buffer[] = [];

      return new Promise((resolve, reject) => {
        pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk));
        pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
        pdfDoc.on('error', reject);
        pdfDoc.end();
      });
    } catch (error) {
      logger.error('导出PDF失败', error);
      throw createError('导出PDF失败', 500, 'EXPORT_PDF_FAILED');
    }
  }

  private static createPdfDocumentDefinition(
    report: WeeklyReport,
    sectName: string,
    radarImage: Buffer,
    growthImage: Buffer,
    revenueImage: Buffer,
    contributionImage: Buffer
  ): any {
    const formatDate = (date: Date): string => {
      return new Date(date).toLocaleDateString('zh-CN');
    };

    return {
      content: [
        {
          text: `${sectName} - 每周发展报告`,
          style: 'header',
          alignment: 'center',
        },
        {
          text: `报告周期: ${formatDate(report.weekStart)} - ${formatDate(report.weekEnd)}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 20],
        },
        {
          text: '门派发展总结',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          text: report.summary,
          style: 'body',
          margin: [0, 0, 0, 20],
        },
        {
          text: '弟子成长曲线',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          image: growthImage.toString('base64'),
          width: 500,
          margin: [0, 0, 0, 20],
        },
        {
          text: '建筑贡献排名',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          image: contributionImage.toString('base64'),
          width: 500,
          margin: [0, 0, 0, 20],
        },
        {
          text: '任务收益统计',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          image: revenueImage.toString('base64'),
          width: 500,
          margin: [0, 0, 0, 20],
        },
        {
          text: '战力雷达图',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          image: radarImage.toString('base64'),
          width: 400,
          alignment: 'center',
          margin: [0, 0, 0, 20],
        },
        {
          text: '战力详情',
          style: 'sectionHeader',
          margin: [0, 10, 0, 10],
        },
        {
          style: 'tableExample',
          table: {
            body: [
              ['属性', '数值'],
              ['攻击力', report.powerRadar.attack],
              ['防御力', report.powerRadar.defense],
              ['内功', report.powerRadar.internal],
              ['剑法', report.powerRadar.sword],
              ['拳法', report.powerRadar.fist],
              ['身法', report.powerRadar.speed],
            ],
          },
        },
      ],
      styles: {
        header: {
          fontSize: 24,
          bold: true,
          margin: [0, 0, 0, 10],
        },
        subheader: {
          fontSize: 14,
          margin: [0, 0, 0, 10],
        },
        sectionHeader: {
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 5],
          fillColor: '#eeeeee',
        },
        body: {
          fontSize: 12,
          lineHeight: 1.5,
        },
        tableExample: {
          margin: [0, 5, 0, 15],
        },
      },
      defaultStyle: {
        font: 'Roboto',
      },
    };
  }

  static async generateRadarChartImage(radarData: PowerRadar): Promise<Buffer> {
    const configuration = {
      type: 'radar' as const,
      data: {
        labels: ['攻击力', '防御力', '内功', '剑法', '拳法', '身法'],
        datasets: [
          {
            label: '门派战力',
            data: [
              radarData.attack,
              radarData.defense,
              radarData.internal,
              radarData.sword,
              radarData.fist,
              radarData.speed,
            ],
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            borderColor: 'rgba(54, 162, 235, 1)',
            borderWidth: 2,
            pointBackgroundColor: 'rgba(54, 162, 235, 1)',
          },
        ],
      },
      options: {
        responsive: false,
        scales: {
          r: {
            beginAtZero: true,
            max: 100,
            ticks: {
              stepSize: 20,
            },
          },
        },
        plugins: {
          legend: {
            position: 'top' as const,
          },
        },
      },
    };

    return this.getChartCanvas().renderToBuffer(configuration, 'image/png');
  }

  static async generateLineChartImage(
    data: { label: string; value: number }[],
    title: string
  ): Promise<Buffer> {
    const configuration = {
      type: 'line' as const,
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          {
            label: title,
            data: data.map((d) => d.value),
            backgroundColor: 'rgba(75, 192, 192, 0.2)',
            borderColor: 'rgba(75, 192, 192, 1)',
            borderWidth: 2,
            fill: true,
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: false,
        plugins: {
          title: {
            display: true,
            text: title,
            font: {
              size: 16,
            },
          },
          legend: {
            display: false,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
          },
        },
      },
    };

    return this.getChartCanvas().renderToBuffer(configuration, 'image/png');
  }

  static async generateBarChartImage(
    data: { label: string; value: number }[],
    title: string
  ): Promise<Buffer> {
    const configuration = {
      type: 'bar' as const,
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          {
            label: title,
            data: data.map((d) => d.value),
            backgroundColor: [
              'rgba(255, 99, 132, 0.7)',
              'rgba(54, 162, 235, 0.7)',
              'rgba(255, 206, 86, 0.7)',
              'rgba(75, 192, 192, 0.7)',
              'rgba(153, 102, 255, 0.7)',
            ],
            borderColor: [
              'rgba(255, 99, 132, 1)',
              'rgba(54, 162, 235, 1)',
              'rgba(255, 206, 86, 1)',
              'rgba(75, 192, 192, 1)',
              'rgba(153, 102, 255, 1)',
            ],
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: false,
        plugins: {
          title: {
            display: true,
            text: title,
            font: {
              size: 16,
            },
          },
          legend: {
            display: false,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
          },
        },
      },
    };

    return this.getChartCanvas().renderToBuffer(configuration, 'image/png');
  }

  static scheduleWeeklyReports(): void {
    if (this.cronTask) {
      this.cronTask.stop();
    }

    this.cronTask = cron.schedule('0 0 * * 1', async () => {
      logger.info('开始生成所有门派的周报告...');

      try {
        const sects = await Sect.findAll({
          attributes: ['id', 'name'],
        });

        const results = await Promise.allSettled(
          sects.map((sect) =>
            this.generateWeeklyReport(sect.id).catch((error) => {
              logger.error(`生成门派 ${sect.name} 周报告失败`, error);
              throw error;
            })
          )
        );

        const successCount = results.filter((r) => r.status === 'fulfilled').length;
        const failCount = results.filter((r) => r.status === 'rejected').length;

        logger.info(`周报告生成完成: 成功 ${successCount}, 失败 ${failCount}`);

        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() - this.WEEKLY_REPORT_EXPIRY_DAYS);

        await WeeklyReport.destroy({
          where: {
            createdAt: { [Op.lt]: expiryDate },
          },
          force: true,
        });

        logger.info('过期周报告已清理');
      } catch (error) {
        logger.error('周报告定时任务失败', error);
      }
    });

    logger.info('周报告定时任务已启动 (每周一 00:00)');
  }

  static stopWeeklyReports(): void {
    if (this.cronTask) {
      this.cronTask.stop();
      this.cronTask = null;
      logger.info('周报告定时任务已停止');
    }
  }

  static generateSectSummary(
    sect: Sect,
    discipleGrowth: DiscipleGrowthEntry[],
    buildingContribution: BuildingContributionEntry[],
    taskRevenue: TaskRevenueEntry[],
    powerRadar: PowerRadar
  ): string {
    const startCount = discipleGrowth[0]?.count || 0;
    const endCount = discipleGrowth[discipleGrowth.length - 1]?.count || 0;
    const discipleChange = endCount - startCount;

    const totalContribution = buildingContribution.reduce(
      (sum, b) => sum + b.totalContribution,
      0
    );

    const totalSilver = taskRevenue.reduce((sum, t) => sum + t.silver, 0);
    const totalExp = taskRevenue.reduce((sum, t) => sum + t.exp, 0);

    const radarValues = Object.values(powerRadar);
    const avgPower = Math.floor(radarValues.reduce((a, b) => a + b, 0) / radarValues.length);
    const maxPower = Math.max(...radarValues);
    const maxPowerKey = Object.keys(powerRadar).find(
      (k) => powerRadar[k as keyof PowerRadar] === maxPower
    ) as keyof PowerRadar;

    const powerNames: Record<keyof PowerRadar, string> = {
      attack: '攻击力',
      defense: '防御力',
      internal: '内功',
      sword: '剑法',
      fist: '拳法',
      speed: '身法',
    };

    const parts: string[] = [];

    parts.push(`【${sect.name}】本周发展报告总结：`);
    parts.push('');

    if (discipleChange > 0) {
      parts.push(`✨ 弟子数量增长了 ${discipleChange} 人，门派日益壮大！`);
    } else if (discipleChange < 0) {
      parts.push(`⚠️ 弟子数量减少了 ${Math.abs(discipleChange)} 人，需加强门派凝聚力。`);
    } else {
      parts.push(`📊 弟子数量保持稳定，共 ${endCount} 人。`);
    }

    if (totalContribution > 0) {
      parts.push(`🏗️ 建筑贡献总额 ${totalContribution} 银两，门派建设蒸蒸日上！`);
    }

    if (totalSilver > 0) {
      parts.push(`💰 任务收益：${totalSilver} 银两，${totalExp} 经验。`);
    }

    parts.push(`⚔️ 综合战力指数：${avgPower}，最强属性为【${powerNames[maxPowerKey]}】(${maxPower}分)。`);

    if (avgPower >= 80) {
      parts.push('🌟 门派实力强劲，威震江湖！');
    } else if (avgPower >= 60) {
      parts.push('💪 门派实力不俗，继续努力！');
    } else if (avgPower >= 40) {
      parts.push('📈 门派稳步发展，潜力巨大。');
    } else {
      parts.push('🌱 门派尚在发展初期，需广收贤才，勤修武艺。');
    }

    return parts.join('\n');
  }
}

export default ReportService;
