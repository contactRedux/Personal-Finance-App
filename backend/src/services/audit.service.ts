import { Request } from 'express';
import { prisma } from '../config/database';
import { logger } from '../config/logger';

export class AuditService {
  async log(
    userId: string,
    action: string,
    resource: string,
    resourceId?: string,
    req?: Request,
  ): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId,
          action,
          resource,
          resourceId,
          ipAddress: req?.ip,
          userAgent: req?.headers['user-agent'],
        },
      });
    } catch (err) {
      logger.error('Audit log failed', { userId, action, error: (err as Error).message });
    }
  }
}
