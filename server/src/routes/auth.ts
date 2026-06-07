import { Router } from 'express';
import Joi from 'joi';
import { asyncHandler } from '@/middleware/errorHandler';
import { validateBody, validateQuery } from '@/middleware/validation';
import { authenticate } from '@/middleware/auth';
import { AuthService } from '@/services';

const router = Router();

const registerSchema = Joi.object({
  username: Joi.string().min(3).max(30).alphanum().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).max(50).required(),
  nickname: Joi.string().min(2).max(30).required(),
});

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
});

const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).max(50).required(),
});

const updateProfileSchema = Joi.object({
  nickname: Joi.string().min(2).max(30).optional(),
  avatar: Joi.string().uri().optional(),
});

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await AuthService.register(
      req.body.username,
      req.body.email,
      req.body.password,
      req.body.nickname
    );
    res.status(201).json({
      data: { user, token },
      message: '注册成功',
    });
  })
);

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await AuthService.login(
      req.body.username,
      req.body.password
    );
    res.json({
      data: { user, token },
      message: '登录成功',
    });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    await AuthService.logout(req.user!.userId, token || '');
    res.json({ message: '登出成功' });
  })
);

router.post(
  '/refresh-token',
  validateBody(Joi.object({ token: Joi.string().required() })),
  asyncHandler(async (req, res) => {
    const token = await AuthService.refreshToken(req.body.token);
    res.json({ data: { token } });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await AuthService.getUserById(req.user!.userId);
    res.json({ data: user });
  })
);

router.put(
  '/profile',
  authenticate,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const user = await AuthService.updateUserProfile(req.user!.userId, req.body);
    res.json({ data: user, message: '资料更新成功' });
  })
);

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    await AuthService.changePassword(
      req.user!.userId,
      req.body.oldPassword,
      req.body.newPassword
    );
    res.json({ message: '密码修改成功' });
  })
);

router.post(
  '/reset-password',
  validateBody(Joi.object({ email: Joi.string().email().required() })),
  asyncHandler(async (req, res) => {
    await AuthService.resetPassword(req.body.email);
    res.json({ message: '重置密码邮件已发送' });
  })
);

router.get(
  '/online-users',
  asyncHandler(async (req, res) => {
    const count = await AuthService.getOnlineUsers();
    res.json({ data: { count } });
  })
);

router.get(
  '/health',
  (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  }
);

export default router;
