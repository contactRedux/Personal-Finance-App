import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { sendSuccess } from '../utils/response';
import { AuthRequest } from '../middleware/auth.middleware';
import { EmailService } from '../services/email.service';
import { AuditService } from '../services/audit.service';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';

const emailService = new EmailService();
const auditService = new AuditService();

export class AuthController {
  // ── Register ──────────────────────────────────────────────
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, firstName, lastName } = req.body;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) return next(new AppError('Email already in use', 409));

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await prisma.user.create({
        data: { email, passwordHash, firstName, lastName },
        select: { id: true, email: true, firstName: true, lastName: true, createdAt: true },
      });

      await emailService.sendVerificationEmail(user.email, user.id);
      await auditService.log(user.id, 'REGISTER', 'user', user.id, req);

      sendSuccess(res, { user }, 201);
    } catch (err) {
      next(err);
    }
  }

  // ── Login ─────────────────────────────────────────────────
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return next(new AppError('Invalid email or password', 401));
      }

      if (user.status !== 'ACTIVE') {
        return next(new AppError('Account is inactive or suspended', 403));
      }

      // If MFA enabled, return partial token requiring OTP
      if (user.isMfaEnabled) {
        sendSuccess(res, { requiresMfa: true, userId: user.id }, 200);
        return;
      }

      const tokens = await this._issueTokens(user, req);
      await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
      await auditService.log(user.id, 'LOGIN', 'user', user.id, req);

      sendSuccess(res, tokens);
    } catch (err) {
      next(err);
    }
  }

  // ── Verify MFA ────────────────────────────────────────────
  async verifyMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, otp } = req.body;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user?.mfaSecret) return next(new AppError('MFA not configured', 400));

      const isValid = authenticator.verify({ token: otp, secret: user.mfaSecret });
      if (!isValid) return next(new AppError('Invalid OTP', 401));

      const tokens = await this._issueTokens(user, req);
      await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
      sendSuccess(res, tokens);
    } catch (err) {
      next(err);
    }
  }

  // ── Refresh Token ─────────────────────────────────────────
  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const stored = await prisma.refreshToken.findUnique({ where: { token: refreshToken } });

      if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
        return next(new AppError('Invalid or expired refresh token', 401));
      }

      const payload = verifyRefreshToken(refreshToken);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.status !== 'ACTIVE') return next(new AppError('User not found', 401));

      // Rotate: revoke old, issue new
      await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
      const tokens = await this._issueTokens(user, req);
      sendSuccess(res, tokens);
    } catch (err) {
      next(err);
    }
  }

  // ── Logout ────────────────────────────────────────────────
  async logout(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;
      if (refreshToken) {
        await prisma.refreshToken.updateMany({
          where: { token: refreshToken },
          data: { revokedAt: new Date() },
        });
      }
      sendSuccess(res, { message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }

  // ── Setup MFA ─────────────────────────────────────────────
  async setupMfa(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return next(new AppError('User not found', 404));

      const secret = authenticator.generateSecret();
      const otpAuth = authenticator.keyuri(user.email, 'FinanceApp', secret);
      const qrCode = await QRCode.toDataURL(otpAuth);

      await prisma.user.update({ where: { id: userId }, data: { mfaSecret: secret } });

      sendSuccess(res, { secret, qrCode });
    } catch (err) {
      next(err);
    }
  }

  // ── Enable MFA ────────────────────────────────────────────
  async enableMfa(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { otp } = req.body;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user?.mfaSecret) return next(new AppError('MFA secret not set up', 400));

      const isValid = authenticator.verify({ token: otp, secret: user.mfaSecret });
      if (!isValid) return next(new AppError('Invalid OTP', 400));

      await prisma.user.update({ where: { id: userId }, data: { isMfaEnabled: true } });
      sendSuccess(res, { message: 'MFA enabled' });
    } catch (err) {
      next(err);
    }
  }

  // ── Forgot Password ───────────────────────────────────────
  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });
      // Always return same response to prevent email enumeration
      if (user) {
        await emailService.sendPasswordReset(user.email, user.id);
      }
      sendSuccess(res, { message: 'If that email exists, a reset link was sent' });
    } catch (err) {
      next(err);
    }
  }

  // ── Verify Email ──────────────────────────────────────────
  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      // Simplified: token IS the user id (real impl: use signed tokens)
      const user = await prisma.user.findUnique({ where: { id: token } });
      if (!user) return next(new AppError('Invalid verification token', 400));

      await prisma.user.update({ where: { id: token }, data: { isEmailVerified: true } });
      sendSuccess(res, { message: 'Email verified successfully' });
    } catch (err) {
      next(err);
    }
  }

  // ── Helper ────────────────────────────────────────────────
  private async _issueTokens(
    user: { id: string; email: string; role: string },
    req: Request,
  ) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    const refreshExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: refreshExpiry,
        ipAddress: req.ip,
        deviceInfo: req.headers['user-agent'] ?? null,
      },
    });

    return { accessToken, refreshToken, expiresIn: 900 };
  }
}
