import { Router } from 'express';
import Joi from 'joi';
import { asyncHandler } from '@/middleware/errorHandler';
import { validateBody, validateParams, validateQuery } from '@/middleware/validation';
import { authenticate, requireSectMembership } from '@/middleware/auth';
import { TradeService, ReportService, LeaderboardService } from '@/services';
import { TradeType } from '@shared/types';
import { RankType } from '@/services/LeaderboardService';

const router = Router();

const listItemSchema = Joi.object({
  itemType: Joi.string().valid('skill_book', 'pill', 'material').required(),
  itemId: Joi.string().required(),
  itemName: Joi.string().min(2).max(100).required(),
  price: Joi.number().min(1).required(),
  quantity: Joi.number().min(1).default(1),
});

const buyItemSchema = Joi.object({
  tradeId: Joi.string().uuid().required(),
});

const createBountySchema = Joi.object({
  targetId: Joi.string().uuid().required(),
  targetName: Joi.string().min(2).max(50).required(),
  reward: Joi.number().min(100).required(),
  reason: Joi.string().max(500).optional(),
});

const priceSuggestionSchema = Joi.object({
  itemType: Joi.string().valid('skill_book', 'pill', 'material').required(),
  itemName: Joi.string().min(2).max(100).required(),
});

const tradeIdParamSchema = Joi.object({
  tradeId: Joi.string().uuid().required(),
});

const reportIdParamSchema = Joi.object({
  reportId: Joi.string().uuid().required(),
});

const sectIdParamSchema = Joi.object({
  sectId: Joi.string().uuid().required(),
});

const listMarketSchema = Joi.object({
  page: Joi.number().min(1).default(1),
  pageSize: Joi.number().min(1).max(100).default(20),
  itemType: Joi.string().valid('skill_book', 'pill', 'material').optional(),
  minPrice: Joi.number().min(0).optional(),
  maxPrice: Joi.number().min(0).optional(),
  sortBy: Joi.string().valid('price', 'createdAt').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
});

const leaderboardSchema = Joi.object({
  page: Joi.number().min(1).default(1),
  pageSize: Joi.number().min(1).max(100).default(20),
});

router.post(
  '/trade/list',
  authenticate,
  validateBody(listItemSchema),
  asyncHandler(async (req, res) => {
    const trade = await TradeService.listItem(
      req.user!.userId,
      req.body.itemType as TradeType,
      req.body.itemId,
      req.body.itemName,
      req.body.price
    );
    res.status(201).json({ data: trade, message: '物品已上架' });
  })
);

router.post(
  '/trade/:tradeId/cancel',
  authenticate,
  validateParams(tradeIdParamSchema),
  asyncHandler(async (req, res) => {
    await TradeService.cancelListing(req.params.tradeId, req.user!.userId);
    res.json({ message: '已下架' });
  })
);

router.post(
  '/trade/buy',
  authenticate,
  validateBody(buyItemSchema),
  asyncHandler(async (req, res) => {
    const trade = await TradeService.buyItem(req.body.tradeId, req.user!.userId);
    res.json({ data: trade, message: '购买成功' });
  })
);

router.get(
  '/trade/price-suggestion',
  validateQuery(priceSuggestionSchema),
  asyncHandler(async (req, res) => {
    const suggestion = await TradeService.getPriceSuggestion(
      req.query.itemType as TradeType,
      req.query.itemName as string
    );
    res.json({ data: suggestion });
  })
);

router.get(
  '/trade/market',
  validateQuery(listMarketSchema),
  asyncHandler(async (req, res) => {
    const result = await TradeService.getMarketListings(
      {
        itemType: req.query.itemType as TradeType,
        minPrice: Number(req.query.minPrice),
        maxPrice: Number(req.query.maxPrice),
      },
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/trade/my-listings',
  authenticate,
  asyncHandler(async (req, res) => {
    const listings = await TradeService.getMyListings(req.user!.userId);
    res.json({ data: listings });
  })
);

router.get(
  '/trade/history',
  authenticate,
  validateQuery(Joi.object({
    page: Joi.number().min(1).default(1),
    pageSize: Joi.number().min(1).max(100).default(20),
  })),
  asyncHandler(async (req, res) => {
    const result = await TradeService.getTradeHistory(
      req.user!.userId,
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/bounties',
  validateQuery(leaderboardSchema),
  asyncHandler(async (req, res) => {
    const result = await TradeService.getActiveBounties(
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.post(
  '/bounties/create',
  authenticate,
  validateBody(createBountySchema),
  asyncHandler(async (req, res) => {
    const bounty = await TradeService.createBounty(
      req.user!.userId,
      req.body.targetId,
      req.body.targetName,
      { silver: req.body.reward },
      req.body.reason
    );
    res.status(201).json({ data: bounty, message: '悬赏已发布' });
  })
);

router.post(
  '/bounties/:bountyId/claim',
  authenticate,
  validateParams(Joi.object({ bountyId: Joi.string().uuid().required() })),
  asyncHandler(async (req, res) => {
    const bounty = await TradeService.claimBounty(req.params.bountyId, req.user!.userId);
    res.json({ data: bounty, message: '悬赏已领取' });
  })
);

router.get(
  '/reports/weekly/:sectId',
  validateParams(sectIdParamSchema),
  validateQuery(Joi.object({
    page: Joi.number().min(1).default(1),
    pageSize: Joi.number().min(1).max(100).default(10),
  })),
  asyncHandler(async (req, res) => {
    const result = await ReportService.getWeeklyReports(
      req.params.sectId,
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/reports/:reportId',
  validateParams(reportIdParamSchema),
  asyncHandler(async (req, res) => {
    const report = await ReportService.getReportById(req.params.reportId);
    res.json({ data: report });
  })
);

router.get(
  '/reports/:reportId/export-pdf',
  authenticate,
  requireSectMembership,
  validateParams(reportIdParamSchema),
  asyncHandler(async (req, res) => {
    const pdfBuffer = await ReportService.exportReportToPDF(req.params.reportId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="weekly-report-${req.params.reportId}.pdf"`);
    res.send(pdfBuffer);
  })
);

router.post(
  '/reports/generate/:sectId',
  authenticate,
  requireSectMembership,
  validateParams(sectIdParamSchema),
  asyncHandler(async (req, res) => {
    const report = await ReportService.generateWeeklyReport(req.params.sectId);
    res.status(201).json({ data: report, message: '报告生成成功' });
  })
);

router.get(
  '/leaderboards/sect-reputation',
  validateQuery(leaderboardSchema),
  asyncHandler(async (req, res) => {
    const result = await LeaderboardService.getSectReputationLeaderboard(
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/leaderboards/disciple-level',
  validateQuery(leaderboardSchema),
  asyncHandler(async (req, res) => {
    const result = await LeaderboardService.getDiscipleLevelLeaderboard(
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/leaderboards/war-winrate',
  validateQuery(leaderboardSchema),
  asyncHandler(async (req, res) => {
    const result = await LeaderboardService.getWarWinRateLeaderboard(
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/leaderboards/sect-power',
  validateQuery(leaderboardSchema),
  asyncHandler(async (req, res) => {
    const result = await LeaderboardService.getSectPowerLeaderboard(
      Number(req.query.page),
      Number(req.query.pageSize)
    );
    res.json({ data: result });
  })
);

router.get(
  '/leaderboards/my-rank',
  authenticate,
  requireSectMembership,
  validateQuery(Joi.object({
    type: Joi.string().valid('sect_reputation', 'disciple_level', 'war_win_rate', 'sect_power').required(),
  })),
  asyncHandler(async (req, res) => {
    const rank = await LeaderboardService.getMySectRank(
      req.user!.sectId!,
      req.query.type as RankType
    );
    res.json({ data: { rank } });
  })
);

router.get(
  '/leaderboards/sect-details/:sectId',
  validateParams(sectIdParamSchema),
  asyncHandler(async (req, res) => {
    const details = await LeaderboardService.getSectDetailsForLeaderboard(req.params.sectId);
    res.json({ data: details });
  })
);

router.post(
  '/leaderboards/refresh',
  authenticate,
  asyncHandler(async (req, res) => {
    await LeaderboardService.refreshAllLeaderboards();
    res.json({ message: '排行榜已刷新' });
  })
);

export default router;
