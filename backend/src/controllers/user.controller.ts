import { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/response';

export class UserController {
  async getProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: {
          id: true, email: true, firstName: true, lastName: true,
          avatarUrl: true, phoneNumber: true, currency: true,
          locale: true, timezone: true, isEmailVerified: true,
          isMfaEnabled: true, role: true, createdAt: true, lastLoginAt: true,
        },
      });
      sendSuccess(res, { user });
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const allowed = ['firstName', 'lastName', 'phoneNumber', 'currency', 'locale', 'timezone'];
      const data: Record<string, unknown> = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) data[key] = req.body[key];
      }
      const user = await prisma.user.update({ where: { id: req.user!.id }, data });
      sendSuccess(res, { user });
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) return next(new AppError('User not found', 404));

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) return next(new AppError('Current password is incorrect', 400));

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

      // Revoke all refresh tokens
      await prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      sendSuccess(res, { message: 'Password changed. Please log in again.' });
    } catch (err) {
      next(err);
    }
  }

  async deleteAccount(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { password } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) return next(new AppError('User not found', 404));

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return next(new AppError('Password is incorrect', 400));

      await prisma.user.update({ where: { id: user.id }, data: { status: 'DELETED' } });
      sendSuccess(res, { message: 'Account scheduled for deletion' });
    } catch (err) {
      next(err);
    }
  }

  async getNotifications(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const notifications = await prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      sendSuccess(res, { notifications });
    } catch (err) {
      next(err);
    }
  }

  async markNotificationRead(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      await prisma.notification.updateMany({
        where: { userId: req.user!.id, id: req.params.id },
        data: { isRead: true },
      });
      sendSuccess(res, { message: 'Notification marked read' });
    } catch (err) {
      next(err);
    }
  }

  async markAllNotificationsRead(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      await prisma.notification.updateMany({
        where: { userId: req.user!.id, isRead: false },
        data: { isRead: true },
      });
      sendSuccess(res, { message: 'All notifications marked read' });
    } catch (err) {
      next(err);
    }
  }
}
