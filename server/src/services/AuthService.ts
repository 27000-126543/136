import { Op } from 'sequelize';
import { User, UserRole } from '@/models';
import type { UserAttributes } from '@/models';
import { createError } from '@/middleware/errorHandler';
import { redis } from '@/config/redis';
import { logger } from '@/config/logger';
import { generateToken, verifyToken, JwtPayload } from '@/utils/jwt';
import { hashPassword, comparePassword } from '@/utils/crypto';
import { REDIS_KEYS } from '@shared/types';

interface LoginResult {
  user: Omit<UserAttributes, 'password'>;
  token: string;
}

interface OnlineUser {
  userId: string;
  username: string;
  nickname: string;
  avatar?: string;
  sectId?: string;
  loggedInAt: number;
}

interface PasswordResetToken {
  userId: string;
  token: string;
  expiresAt: number;
}

interface EmailVerificationCode {
  userId: string;
  code: string;
  expiresAt: number;
}

export class AuthService {
  private static readonly PASSWORD_RESET_TTL = 3600;
  private static readonly EMAIL_VERIFY_TTL = 1800;
  private static readonly SESSION_TTL = 7 * 24 * 3600;
  private static readonly USERNAME_REGEX = /^[a-zA-Z0-9_]{3,50}$/;
  private static readonly PASSWORD_REGEX = /^.{6,100}$/;
  private static readonly NICKNAME_REGEX = /^[\u4e00-\u9fa5a-zA-Z0-9_]{2,50}$/;

  static async register(
    username: string,
    email: string,
    password: string,
    nickname: string
  ): Promise<User> {
    if (!this.USERNAME_REGEX.test(username)) {
      throw createError(
        '用户名只能包含字母、数字和下划线，长度3-50个字符',
        400,
        'INVALID_USERNAME'
      );
    }

    if (!this.PASSWORD_REGEX.test(password)) {
      throw createError('密码长度必须在6-100个字符之间', 400, 'INVALID_PASSWORD');
    }

    if (!this.NICKNAME_REGEX.test(nickname)) {
      throw createError(
        '昵称只能包含中文、字母、数字和下划线，长度2-50个字符',
        400,
        'INVALID_NICKNAME'
      );
    }

    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ username }, { email }],
      },
    });

    if (existingUser) {
      if (existingUser.username === username) {
        throw createError('用户名已存在', 400, 'USERNAME_EXISTS');
      }
      throw createError('邮箱已被注册', 400, 'EMAIL_EXISTS');
    }

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      username,
      email,
      password: hashedPassword,
      nickname,
      role: UserRole.DISCIPLE,
      silver: 1000,
      level: 1,
      exp: 0,
      isOnline: false,
    });

    logger.info(`用户注册成功: userId=${user.id}, username=${username}`);

    return user;
  }

  static async login(username: string, password: string): Promise<LoginResult> {
    const user = await User.findOne({
      where: {
        [Op.or]: [{ username }, { email: username }],
      },
    });

    if (!user) {
      throw createError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
    }

    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      throw createError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
    }

    const token = generateToken({
      userId: user.id,
      username: user.username,
      sectId: user.sectId,
      role: user.role,
    });

    await redis.set(
      REDIS_KEYS.USER_SESSION(user.id),
      token,
      this.SESSION_TTL
    );

    await user.update({
      lastLoginAt: new Date(),
      isOnline: true,
    });

    await this.markUserOnline(user.id);

    const { password: _password, ...userWithoutPassword } = user.toJSON() as UserAttributes;

    logger.info(`用户登录成功: userId=${user.id}, username=${username}`);

    return {
      user: userWithoutPassword,
      token,
    };
  }

  static async logout(userId: string, token: string): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    await redis.del(REDIS_KEYS.USER_SESSION(userId));

    await redis.srem(REDIS_KEYS.ONLINE_USERS, userId);

    await user.update({ isOnline: false });

    logger.info(`用户登出: userId=${userId}`);
  }

  static async refreshToken(token: string): Promise<{ token: string; user: Omit<UserAttributes, 'password'> }> {
    const payload = verifyToken(token);
    if (!payload) {
      throw createError('令牌无效或已过期', 401, 'INVALID_TOKEN');
    }

    const user = await User.findByPk(payload.userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const storedToken = await redis.get(REDIS_KEYS.USER_SESSION(user.id));
    if (!storedToken || storedToken !== token) {
      throw createError('会话已失效，请重新登录', 401, 'SESSION_EXPIRED');
    }

    const newToken = generateToken({
      userId: user.id,
      username: user.username,
      sectId: user.sectId,
      role: user.role,
    });

    await redis.set(
      REDIS_KEYS.USER_SESSION(user.id),
      newToken,
      this.SESSION_TTL
    );

    const { password: _password, ...userWithoutPassword } = user.toJSON() as UserAttributes;

    logger.info(`令牌刷新成功: userId=${user.id}`);

    return {
      token: newToken,
      user: userWithoutPassword,
    };
  }

  static async getUserById(userId: string): Promise<Omit<UserAttributes, 'password'>> {
    const user = await User.findByPk(userId, {
      include: [
        { association: 'sect', attributes: ['id', 'name', 'level'] },
      ],
    });

    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const { password: _password, ...userWithoutPassword } = user.toJSON() as UserAttributes;
    return userWithoutPassword;
  }

  static async updateUserProfile(
    userId: string,
    updates: Partial<{
      nickname: string;
      avatar: string;
    }>
  ): Promise<Omit<UserAttributes, 'password'>> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const validUpdates: Record<string, unknown> = {};

    if (updates.nickname !== undefined) {
      if (!this.NICKNAME_REGEX.test(updates.nickname)) {
        throw createError(
          '昵称只能包含中文、字母、数字和下划线，长度2-50个字符',
          400,
          'INVALID_NICKNAME'
        );
      }
      validUpdates.nickname = updates.nickname;
    }

    if (updates.avatar !== undefined) {
      if (updates.avatar.length > 500) {
        throw createError('头像URL长度不能超过500个字符', 400, 'INVALID_AVATAR');
      }
      validUpdates.avatar = updates.avatar;
    }

    await user.update(validUpdates);

    const { password: _password, ...userWithoutPassword } = user.toJSON() as UserAttributes;

    logger.info(`用户资料更新: userId=${userId}, updates=${JSON.stringify(validUpdates)}`);

    return userWithoutPassword;
  }

  static async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const isValidPassword = await comparePassword(oldPassword, user.password);
    if (!isValidPassword) {
      throw createError('旧密码错误', 400, 'INVALID_OLD_PASSWORD');
    }

    if (!this.PASSWORD_REGEX.test(newPassword)) {
      throw createError('新密码长度必须在6-100个字符之间', 400, 'INVALID_NEW_PASSWORD');
    }

    const hashedPassword = await hashPassword(newPassword);
    await user.update({ password: hashedPassword });

    await redis.del(REDIS_KEYS.USER_SESSION(userId));

    logger.info(`用户密码修改成功: userId=${userId}`);
  }

  static async resetPassword(email: string): Promise<{ resetToken: string }> {
    const user = await User.findOne({ where: { email } });
    if (!user) {
      throw createError('该邮箱未注册', 404, 'EMAIL_NOT_FOUND');
    }

    const resetToken = require('crypto').randomBytes(32).toString('hex');
    const resetData: PasswordResetToken = {
      userId: user.id,
      token: resetToken,
      expiresAt: Date.now() + this.PASSWORD_RESET_TTL * 1000,
    };

    await redis.set(
      `password:reset:${resetToken}`,
      JSON.stringify(resetData),
      this.PASSWORD_RESET_TTL
    );

    logger.info(`密码重置请求: userId=${user.id}, email=${email}`);

    return { resetToken };
  }

  static async verifyEmail(userId: string, code: string): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const key = `email:verify:${userId}`;
    const storedCode = await redis.get(key);

    if (!storedCode) {
      throw createError('验证码已过期或不存在', 400, 'CODE_EXPIRED');
    }

    if (storedCode !== code) {
      throw createError('验证码错误', 400, 'INVALID_CODE');
    }

    await redis.del(key);

    logger.info(`邮箱验证成功: userId=${userId}`);
  }

  static async getOnlineUsers(): Promise<OnlineUser[]> {
    const onlineUserIds = await redis.smembers(REDIS_KEYS.ONLINE_USERS);

    if (onlineUserIds.length === 0) {
      return [];
    }

    const users = await User.findAll({
      where: { id: { [Op.in]: onlineUserIds } },
      attributes: ['id', 'username', 'nickname', 'avatar', 'sectId', 'lastLoginAt'],
    });

    return users.map((user) => ({
      userId: user.id,
      username: user.username,
      nickname: user.nickname,
      avatar: user.avatar,
      sectId: user.sectId,
      loggedInAt: user.lastLoginAt?.getTime() || Date.now(),
    }));
  }

  static async markUserOnline(userId: string): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    await redis.sadd(REDIS_KEYS.ONLINE_USERS, userId);

    await user.update({ isOnline: true });

    logger.debug(`用户标记为在线: userId=${userId}`);
  }

  static async markUserOffline(userId: string): Promise<void> {
    const user = await User.findByPk(userId);
    if (!user) {
      return;
    }

    await redis.srem(REDIS_KEYS.ONLINE_USERS, userId);

    await user.update({ isOnline: false });

    logger.debug(`用户标记为离线: userId=${userId}`);
  }

  static async authenticateSocket(
    socket: {
      handshake: {
        auth: { token?: string };
        query: { token?: string };
      };
      request: { headers: { authorization?: string } };
      data: Record<string, unknown>;
    },
    next: (err?: Error) => void
  ): Promise<void> {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.query?.token ||
        socket.request.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(createError('未提供认证令牌', 401, 'NO_TOKEN'));
      }

      const payload = verifyToken(token);
      if (!payload) {
        return next(createError('认证令牌无效或已过期', 401, 'INVALID_TOKEN'));
      }

      const storedToken = await redis.get(REDIS_KEYS.USER_SESSION(payload.userId));
      if (!storedToken) {
        return next(createError('会话已失效，请重新登录', 401, 'SESSION_EXPIRED'));
      }

      const user = await User.findByPk(payload.userId);
      if (!user) {
        return next(createError('用户不存在', 404, 'USER_NOT_FOUND'));
      }

      socket.data.userId = payload.userId;
      socket.data.username = payload.username;
      socket.data.sectId = payload.sectId;
      socket.data.role = payload.role;

      await this.markUserOnline(payload.userId);

      next();
    } catch (error) {
      logger.error('Socket认证失败:', error);
      next(createError('认证过程中发生错误', 500, 'AUTH_ERROR'));
    }
  }

  static async generateEmailVerificationCode(userId: string): Promise<string> {
    const user = await User.findByPk(userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const key = `email:verify:${userId}`;

    await redis.set(key, code, this.EMAIL_VERIFY_TTL);

    logger.info(`邮箱验证码生成: userId=${userId}`);

    return code;
  }

  static async completePasswordReset(resetToken: string, newPassword: string): Promise<void> {
    const key = `password:reset:${resetToken}`;
    const storedData = await redis.get(key);

    if (!storedData) {
      throw createError('重置令牌已过期或不存在', 400, 'TOKEN_EXPIRED');
    }

    const resetData: PasswordResetToken = JSON.parse(storedData);

    if (resetData.expiresAt < Date.now()) {
      await redis.del(key);
      throw createError('重置令牌已过期', 400, 'TOKEN_EXPIRED');
    }

    if (!this.PASSWORD_REGEX.test(newPassword)) {
      throw createError('新密码长度必须在6-100个字符之间', 400, 'INVALID_NEW_PASSWORD');
    }

    const user = await User.findByPk(resetData.userId);
    if (!user) {
      throw createError('用户不存在', 404, 'USER_NOT_FOUND');
    }

    const hashedPassword = await hashPassword(newPassword);
    await user.update({ password: hashedPassword });

    await redis.del(key);
    await redis.del(REDIS_KEYS.USER_SESSION(resetData.userId));

    logger.info(`密码重置完成: userId=${resetData.userId}`);
  }
}

export default AuthService;
