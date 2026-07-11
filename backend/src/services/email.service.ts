import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }

  async sendVerificationEmail(email: string, userId: string): Promise<void> {
    const link = `${env.APP_URL}/api/auth/verify-email/${userId}`;
    await this._send(email, 'Verify your email address', `
      <h2>Welcome to Personal Finance App</h2>
      <p>Please verify your email address by clicking the link below:</p>
      <a href="${link}" style="padding:10px 20px;background:#3b82d4;color:#fff;text-decoration:none;border-radius:4px">Verify Email</a>
      <p>This link expires in 24 hours.</p>
    `);
  }

  async sendPasswordReset(email: string, userId: string): Promise<void> {
    const link = `${env.APP_URL}/reset-password/${userId}`;
    await this._send(email, 'Reset your password', `
      <h2>Password Reset Request</h2>
      <p>Click the link below to reset your password:</p>
      <a href="${link}" style="padding:10px 20px;background:#3b82d4;color:#fff;text-decoration:none;border-radius:4px">Reset Password</a>
      <p>If you did not request this, please ignore this email.</p>
    `);
  }

  async sendBudgetAlert(email: string, categoryName: string, spent: number, allocated: number): Promise<void> {
    await this._send(email, `Budget Alert: ${categoryName}`, `
      <h2>Budget Alert</h2>
      <p>You've spent <strong>$${spent.toFixed(2)}</strong> of your <strong>$${allocated.toFixed(2)}</strong> budget for <strong>${categoryName}</strong>.</p>
      <p>You've used ${((spent / allocated) * 100).toFixed(0)}% of your budget.</p>
    `);
  }

  async sendGoalMilestone(email: string, goalName: string, percentage: number): Promise<void> {
    await this._send(email, `Goal Milestone: ${goalName}`, `
      <h2>🎯 Goal Milestone Reached!</h2>
      <p>You've reached <strong>${percentage}%</strong> of your goal: <strong>${goalName}</strong>. Keep it up!</p>
    `);
  }

  private async _send(to: string, subject: string, html: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: env.SMTP_FROM,
        to,
        subject,
        html,
      });
    } catch (err) {
      logger.error('Email send failed', { to, subject, error: (err as Error).message });
    }
  }
}
