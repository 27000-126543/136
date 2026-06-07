import { Op, Transaction } from 'sequelize';
import {
  Trade,
  TradeStatus,
  User,
  PriceHistory,
  Announcement,
  AnnouncementType,
  Bounty,
  BountyStatus,
  BountyReward,
  Sect,
} from '@/models';
import type {
  TradeCreationAttributes,
  PriceHistoryCreationAttributes,
  AnnouncementCreationAttributes,
  BountyCreationAttributes,
} from '@/models';
import { createError } from '@/middleware/errorHandler';
import { logger } from '@/config/logger';
import { sequelize } from '@/config/database';
import { eventEmitter } from '@/utils/eventEmitter';
import { TradeType, PriceSuggestion, REDIS_KEYS } from '@shared/types';
import { redis } from '@/config/redis';
import { randomInt } from '@/utils/random';

export enum TradeEvents {
  ITEM_LISTED = 'trade:item_listed',
  ITEM_SOLD = 'trade:item_sold',
  LISTING_CANCELLED = 'trade:listing_cancelled',
  ANNOUNCEMENT_CREATED = 'trade:announcement_created',
  BOUNTY_CREATED = 'trade:bounty_created',
  BOUNTY_CLAIMED = 'trade:bounty_claimed',
  BOUNTY_EVENT_TRIGGERED = 'trade:bounty_event_triggered',
}

export class TradeService {
  private static readonly HIGH_VALUE_THRESHOLD = 10000;
  private static readonly BOUNTY_EVENT_CHANCE = 0.1;
  private static readonly PRICE_HISTORY_DAYS = 7;
  private static readonly BOUNTY_EXPIRY_DAYS = 7;

  static async listItem(
    sellerId: string,
    itemType: TradeType,
    itemId: string,
    itemName: string,
    price: number
  ): Promise<Trade> {
    if (price <= 0) {
      throw createError('价格必须大于0', 400, 'INVALID_PRICE');
    }

    const seller = await User.findByPk(sellerId);
    if (!seller) {
      throw createError('卖家不存在', 404, 'SELLER_NOT_FOUND');
    }

    const existingListing = await Trade.findOne({
      where: {
        sellerId,
        itemId,
        status: TradeStatus.LISTED,
      },
    });

    if (existingListing) {
      throw createError('该物品已在出售中', 400, 'ITEM_ALREADY_LISTED');
    }

    const transaction = await sequelize.transaction();

    try {
      const trade = await Trade.create(
        {
          sellerId,
          itemType,
          itemId,
          itemName,
          price,
          status: TradeStatus.LISTED,
          listedAt: new Date(),
        },
        { transaction }
      );

      await transaction.commit();

      eventEmitter.emitToUser(sellerId, TradeEvents.ITEM_LISTED, {
        tradeId: trade.id,
        itemName,
        price,
      });

      return trade;
    } catch (error) {
      await transaction.rollback();
      logger.error('上架物品失败', error);
      throw createError('上架物品失败', 500, 'LIST_ITEM_FAILED');
    }
  }

  static async cancelListing(tradeId: string, sellerId: string): Promise<void> {
    const trade = await Trade.findByPk(tradeId);
    if (!trade) {
      throw createError('交易不存在', 404, 'TRADE_NOT_FOUND');
    }

    if (trade.sellerId !== sellerId) {
      throw createError('无权取消此上架', 403, 'PERMISSION_DENIED');
    }

    if (trade.status !== TradeStatus.LISTED) {
      throw createError('该物品已售出或已取消', 400, 'INVALID_TRADE_STATUS');
    }

    const transaction = await sequelize.transaction();

    try {
      await trade.update(
        { status: TradeStatus.CANCELLED },
        { transaction }
      );

      await transaction.commit();

      eventEmitter.emitToUser(sellerId, TradeEvents.LISTING_CANCELLED, {
        tradeId,
        itemName: trade.itemName,
      });
    } catch (error) {
      await transaction.rollback();
      logger.error('取消上架失败', error);
      throw createError('取消上架失败', 500, 'CANCEL_LISTING_FAILED');
    }
  }

  static async buyItem(tradeId: string, buyerId: string): Promise<Trade> {
    const trade = await Trade.findByPk(tradeId, {
      include: [
        { association: 'seller', attributes: ['id', 'nickname'] },
      ],
    });
    if (!trade) {
      throw createError('交易不存在', 404, 'TRADE_NOT_FOUND');
    }

    if (trade.status !== TradeStatus.LISTED) {
      throw createError('该物品已售出或已取消', 400, 'INVALID_TRADE_STATUS');
    }

    if (trade.sellerId === buyerId) {
      throw createError('不能购买自己上架的物品', 400, 'CANNOT_BUY_OWN_ITEM');
    }

    const buyer = await User.findByPk(buyerId);
    if (!buyer) {
      throw createError('买家不存在', 404, 'BUYER_NOT_FOUND');
    }

    if (buyer.silver < trade.price) {
      throw createError('银两不足', 400, 'INSUFFICIENT_SILVER');
    }

    const seller = await User.findByPk(trade.sellerId);
    if (!seller) {
      throw createError('卖家不存在', 404, 'SELLER_NOT_FOUND');
    }

    const transaction = await sequelize.transaction();

    try {
      await buyer.update(
        { silver: buyer.silver - trade.price },
        { transaction }
      );

      await seller.update(
        { silver: seller.silver + trade.price },
        { transaction }
      );

      await trade.update(
        {
          buyerId,
          status: TradeStatus.SOLD,
          soldAt: new Date(),
        },
        { transaction }
      );

      await this.recordPriceHistory(
        trade.itemType,
        trade.itemName,
        trade.price,
        1,
        transaction
      );

      await transaction.commit();

      if (trade.price > this.HIGH_VALUE_THRESHOLD) {
        await this.createAnnouncement(
          AnnouncementType.TRADE,
          '江湖快讯',
          `${buyer.nickname} 以 ${trade.price} 银两购得 ${trade.itemName}！`,
          trade.id
        );

        if (Math.random() < this.BOUNTY_EVENT_CHANCE) {
          await this.triggerBountyEvent(trade);
        }
      }

      eventEmitter.emitToUser(buyerId, TradeEvents.ITEM_SOLD, {
        tradeId,
        itemName: trade.itemName,
        price: trade.price,
        sellerName: seller.nickname,
      });

      eventEmitter.emitToUser(trade.sellerId, TradeEvents.ITEM_SOLD, {
        tradeId,
        itemName: trade.itemName,
        price: trade.price,
        buyerName: buyer.nickname,
      });

      return trade;
    } catch (error) {
      await transaction.rollback();
      logger.error('购买物品失败', error);
      throw createError('购买物品失败', 500, 'BUY_ITEM_FAILED');
    }
  }

  static async getPriceSuggestion(
    itemType: TradeType,
    itemName: string
  ): Promise<PriceSuggestion> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - this.PRICE_HISTORY_DAYS);

    const priceHistories = await PriceHistory.findAll({
      where: {
        itemType,
        itemName,
        tradedAt: { [Op.gte]: sevenDaysAgo },
      },
      attributes: ['price', 'quantity'],
      order: [['tradedAt', 'DESC']],
    });

    if (priceHistories.length === 0) {
      return {
        minPrice: 0,
        maxPrice: 0,
        avgPrice: 0,
        medianPrice: 0,
        recentSales: 0,
      };
    }

    const prices: number[] = [];
    let totalSales = 0;

    for (const history of priceHistories) {
      for (let i = 0; i < history.quantity; i++) {
        prices.push(history.price);
      }
      totalSales += history.quantity;
    }

    const sortedPrices = [...prices].sort((a, b) => a - b);
    const minPrice = sortedPrices[0];
    const maxPrice = sortedPrices[sortedPrices.length - 1];
    const avgPrice = Math.floor(prices.reduce((sum, p) => sum + p, 0) / prices.length);

    const medianIndex = Math.floor(sortedPrices.length / 2);
    const medianPrice =
      sortedPrices.length % 2 === 0
        ? Math.floor((sortedPrices[medianIndex - 1] + sortedPrices[medianIndex]) / 2)
        : sortedPrices[medianIndex];

    return {
      minPrice,
      maxPrice,
      avgPrice,
      medianPrice,
      recentSales: totalSales,
    };
  }

  static async recordPriceHistory(
    itemType: TradeType,
    itemName: string,
    price: number,
    quantity: number,
    transaction?: Transaction
  ): Promise<PriceHistory> {
    const historyData: PriceHistoryCreationAttributes = {
      itemType,
      itemName,
      price,
      quantity,
      tradedAt: new Date(),
    };

    const createOptions = transaction ? { transaction } : {};
    const history = await PriceHistory.create(historyData, createOptions);

    const redisKey = REDIS_KEYS.PRICE_HISTORY(itemName);
    await redis.zadd(redisKey, Date.now(), JSON.stringify({ price, quantity, date: new Date() }));

    return history;
  }

  static async getMarketListings(
    filters: {
      itemType?: TradeType;
      minPrice?: number;
      maxPrice?: number;
      itemName?: string;
      sellerId?: string;
    } = {},
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ rows: Trade[]; count: number }> {
    const where: Record<string, unknown> = {
      status: TradeStatus.LISTED,
    };

    if (filters.itemType) {
      where.itemType = filters.itemType;
    }
    if (filters.minPrice !== undefined) {
      where.price = { ...((where.price as object) || {}), [Op.gte]: filters.minPrice };
    }
    if (filters.maxPrice !== undefined) {
      where.price = { ...((where.price as object) || {}), [Op.lte]: filters.maxPrice };
    }
    if (filters.itemName) {
      where.itemName = { [Op.like]: `%${filters.itemName}%` };
    }
    if (filters.sellerId) {
      where.sellerId = filters.sellerId;
    }

    const { rows, count } = await Trade.findAndCountAll({
      where,
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [
        ['listedAt', 'DESC'],
        ['price', 'ASC'],
      ],
      include: [
        { association: 'seller', attributes: ['id', 'nickname', 'avatar', 'level'] },
      ],
    });

    return { rows, count };
  }

  static async getMyListings(sellerId: string): Promise<Trade[]> {
    const seller = await User.findByPk(sellerId);
    if (!seller) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    return Trade.findAll({
      where: {
        sellerId,
        status: { [Op.in]: [TradeStatus.LISTED, TradeStatus.SOLD] },
      },
      order: [
        ['status', 'ASC'],
        ['listedAt', 'DESC'],
      ],
      include: [
        { association: 'buyer', attributes: ['id', 'nickname', 'avatar'] },
      ],
    });
  }

  static async getTradeHistory(
    userId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ rows: Trade[]; count: number }> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const { rows, count } = await Trade.findAndCountAll({
      where: {
        [Op.or]: [{ sellerId: userId }, { buyerId: userId }],
        status: TradeStatus.SOLD,
      },
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [['soldAt', 'DESC']],
      include: [
        { association: 'seller', attributes: ['id', 'nickname', 'avatar'] },
        { association: 'buyer', attributes: ['id', 'nickname', 'avatar'] },
      ],
    });

    return { rows, count };
  }

  static async getTradeById(tradeId: string): Promise<Trade | null> {
    return Trade.findByPk(tradeId, {
      include: [
        { association: 'seller', attributes: ['id', 'nickname', 'avatar', 'level'] },
        { association: 'buyer', attributes: ['id', 'nickname', 'avatar', 'level'] },
      ],
    });
  }

  static async createAnnouncement(
    type: AnnouncementType,
    title: string,
    content: string,
    relatedId?: string
  ): Promise<Announcement> {
    const announcementData: AnnouncementCreationAttributes = {
      type,
      title,
      content,
      relatedId,
    };

    const announcement = await Announcement.create(announcementData);

    eventEmitter.broadcast(TradeEvents.ANNOUNCEMENT_CREATED, {
      announcementId: announcement.id,
      type,
      title,
      content,
      relatedId,
      createdAt: announcement.createdAt,
    });

    return announcement;
  }

  static async triggerBountyEvent(trade: Trade): Promise<Bounty | null> {
    const sects = await Sect.findAll({
      attributes: ['id', 'name'],
      order: [['reputation', 'DESC']],
      limit: 5,
    });

    if (sects.length < 2) {
      return null;
    }

    const issuer = trade.buyer || (await User.findByPk(trade.buyerId!));
    if (!issuer) {
      return null;
    }

    const targetSect = sects[randomInt(0, sects.length - 1)];

    const bountyAmount = Math.floor(trade.price * 0.1);
    const reward: BountyReward = {
      silver: bountyAmount,
    };

    const bounty = await this.createBounty(
      issuer.id,
      targetSect.id,
      targetSect.name,
      reward,
      `因江湖传闻 ${targetSect.name} 与本次高价交易有关，特发布悬赏。`
    );

    eventEmitter.broadcast(TradeEvents.BOUNTY_EVENT_TRIGGERED, {
      bountyId: bounty.id,
      targetName: targetSect.name,
      reward: bountyAmount,
      triggerTrade: trade.id,
      itemName: trade.itemName,
    });

    return bounty;
  }

  static async createBounty(
    issuerId: string,
    targetId: string,
    targetName: string,
    reward: BountyReward,
    reason: string
  ): Promise<Bounty> {
    if (reward.silver <= 0) {
      throw createError('悬赏金额必须大于0', 400, 'INVALID_REWARD');
    }

    const issuer = await User.findByPk(issuerId);
    if (!issuer) {
      throw createError('发布者不存在', 404, 'ISSUER_NOT_FOUND');
    }

    if (issuer.silver < reward.silver) {
      throw createError('银两不足', 400, 'INSUFFICIENT_SILVER');
    }

    const target = await Sect.findByPk(targetId);
    if (!target) {
      throw createError('目标门派不存在', 404, 'TARGET_NOT_FOUND');
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.BOUNTY_EXPIRY_DAYS);

    const transaction = await sequelize.transaction();

    try {
      await issuer.update(
        { silver: issuer.silver - reward.silver },
        { transaction }
      );

      const bountyData: BountyCreationAttributes = {
        targetId,
        targetName,
        issuerId,
        reward,
        reason,
        status: BountyStatus.ACTIVE,
        expiresAt,
      };

      const bounty = await Bounty.create(bountyData, { transaction });

      await transaction.commit();

      eventEmitter.broadcast(TradeEvents.BOUNTY_CREATED, {
        bountyId: bounty.id,
        targetName,
        reward,
        reason,
        issuerName: issuer.nickname,
      });

      return bounty;
    } catch (error) {
      await transaction.rollback();
      logger.error('创建悬赏失败', error);
      throw createError('创建悬赏失败', 500, 'CREATE_BOUNTY_FAILED');
    }
  }

  static async claimBounty(bountyId: string, claimerId: string): Promise<Bounty> {
    const bounty = await Bounty.findByPk(bountyId, {
      include: [{ association: 'issuer', attributes: ['id', 'nickname'] }],
    });
    if (!bounty) {
      throw createError('悬赏不存在', 404, 'BOUNTY_NOT_FOUND');
    }

    if (bounty.status !== BountyStatus.ACTIVE) {
      throw createError('该悬赏已被领取或已过期', 400, 'INVALID_BOUNTY_STATUS');
    }

    if (bounty.expiresAt < new Date()) {
      await bounty.update({ status: BountyStatus.EXPIRED });
      throw createError('该悬赏已过期', 400, 'BOUNTY_EXPIRED');
    }

    const claimer = await User.findByPk(claimerId);
    if (!claimer) {
      throw createError('领取者不存在', 404, 'CLAIMER_NOT_FOUND');
    }

    const transaction = await sequelize.transaction();

    try {
      await claimer.update(
        { silver: claimer.silver + bounty.reward.silver },
        { transaction }
      );

      await bounty.update(
        { status: BountyStatus.COMPLETED },
        { transaction }
      );

      await transaction.commit();

      eventEmitter.emitToUser(claimerId, TradeEvents.BOUNTY_CLAIMED, {
        bountyId,
        targetName: bounty.targetName,
        reward: bounty.reward,
      });

      if (bounty.issuer) {
        eventEmitter.emitToUser(bounty.issuerId, TradeEvents.BOUNTY_CLAIMED, {
          bountyId,
          claimerName: claimer.nickname,
        });
      }

      return bounty;
    } catch (error) {
      await transaction.rollback();
      logger.error('领取悬赏失败', error);
      throw createError('领取悬赏失败', 500, 'CLAIM_BOUNTY_FAILED');
    }
  }

  static async getActiveBounties(
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ rows: Bounty[]; count: number }> {
    const now = new Date();

    const { rows, count } = await Bounty.findAndCountAll({
      where: {
        status: BountyStatus.ACTIVE,
        expiresAt: { [Op.gt]: now },
      },
      offset: (page - 1) * pageSize,
      limit: pageSize,
      order: [
        ['createdAt', 'DESC'],
        ['reward.silver', 'DESC'],
      ],
      include: [
        { association: 'issuer', attributes: ['id', 'nickname', 'avatar'] },
        { association: 'target', attributes: ['id', 'name', 'reputation'] },
      ],
    });

    return { rows, count };
  }
}

export default TradeService;
