import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '@/utils/jwt';
import { logger } from '@/config/logger';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: '未提供认证令牌' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({ error: '认证令牌无效或已过期' });
      return;
    }

    req.user = payload;
    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(500).json({ error: '认证过程中发生错误' });
  }
};

export const requireSectMembership = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user?.sectId) {
    res.status(403).json({ error: '您还没有加入任何门派' });
    return;
  }
  next();
};

export const requireSectMaster = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user?.sectId) {
    res.status(403).json({ error: '您还没有加入任何门派' });
    return;
  }
  if (req.user.role !== 'master') {
    res.status(403).json({ error: '只有掌门才能执行此操作' });
    return;
  }
  next();
};

export const requireSectElderOrMaster = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user?.sectId) {
    res.status(403).json({ error: '您还没有加入任何门派' });
    return;
  }
  if (req.user.role !== 'master' && req.user.role !== 'elder') {
    res.status(403).json({ error: '只有掌门或长老才能执行此操作' });
    return;
  }
  next();
};
