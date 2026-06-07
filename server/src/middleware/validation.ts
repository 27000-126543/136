import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from './errorHandler';

export const validateBody = (schema: Joi.ObjectSchema) => {
  return asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = await schema.validateAsync(req.body, {
        abortEarly: false,
        stripUnknown: true,
      });
      next();
    } catch (error) {
      if (error instanceof Joi.ValidationError) {
        res.status(400).json({
          error: '数据验证失败',
          details: error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          })),
        });
        return;
      }
      throw error;
    }
  });
};

export const validateParams = (schema: Joi.ObjectSchema) => {
  return asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.params = await schema.validateAsync(req.params, {
        abortEarly: false,
      });
      next();
    } catch (error) {
      if (error instanceof Joi.ValidationError) {
        res.status(400).json({
          error: '参数验证失败',
          details: error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          })),
        });
        return;
      }
      throw error;
    }
  });
};

export const validateQuery = (schema: Joi.ObjectSchema) => {
  return asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.query = await schema.validateAsync(req.query, {
        abortEarly: false,
        stripUnknown: true,
      });
      next();
    } catch (error) {
      if (error instanceof Joi.ValidationError) {
        res.status(400).json({
          error: '查询参数验证失败',
          details: error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message,
          })),
        });
        return;
      }
      throw error;
    }
  });
};
