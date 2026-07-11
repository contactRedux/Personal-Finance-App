import { AuditService } from '../../services/audit.service';
import { prisma } from '../../config/database';

const svc = new AuditService();

beforeEach(() => {
  jest.clearAllMocks();
});

describe('AuditService.log', () => {
  it('creates an audit log record with all fields', async () => {
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({ id: 'al1' });
    const req = { ip: '127.0.0.1', headers: { 'user-agent': 'Jest/1.0' } } as any;
    await svc.log('u1', 'LOGIN', 'user', 'u1', req);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        action: 'LOGIN',
        resource: 'user',
        resourceId: 'u1',
        ipAddress: '127.0.0.1',
        userAgent: 'Jest/1.0',
      },
    });
  });

  it('works without optional req parameter', async () => {
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({});
    await svc.log('u1', 'REGISTER', 'user');
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: 'u1', action: 'REGISTER', resource: 'user' }),
    });
  });

  it('silently swallows database errors without rethrowing', async () => {
    (prisma.auditLog.create as jest.Mock).mockRejectedValueOnce(new Error('DB down'));
    // Should not throw
    await expect(svc.log('u1', 'ACTION', 'resource')).resolves.toBeUndefined();
  });
});
