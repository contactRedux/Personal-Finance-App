import bcrypt from 'bcryptjs';
import { UserController } from '../../controllers/user.controller';
import { prisma } from '../../config/database';

const ctrl = new UserController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}) =>
  ({ body, params, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

const dbUser = {
  id: 'u1',
  email: 'alice@test.com',
  firstName: 'Alice',
  lastName: 'Smith',
  passwordHash: bcrypt.hashSync('OldPass1!', 1),
  currency: 'USD',
  locale: 'en-US',
  timezone: 'UTC',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── getProfile ────────────────────────────────────────────────────────────────
describe('UserController.getProfile', () => {
  it('returns the user profile with 200', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(dbUser);
    await ctrl.getProfile(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { user: dbUser } }));
  });
});

// ── updateProfile ─────────────────────────────────────────────────────────────
describe('UserController.updateProfile', () => {
  it('only updates allowed fields', async () => {
    const updated = { ...dbUser, firstName: 'Alicia' };
    (prisma.user.update as jest.Mock).mockResolvedValueOnce(updated);
    await ctrl.updateProfile(authedReq({ firstName: 'Alicia', passwordHash: 'HACK' }), res, next);
    const updateCall = (prisma.user.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data).toHaveProperty('firstName', 'Alicia');
    expect(updateCall.data).not.toHaveProperty('passwordHash');
    expect(mockStatus).toHaveBeenCalledWith(200);
  });

  it('ignores unknown fields silently', async () => {
    (prisma.user.update as jest.Mock).mockResolvedValueOnce(dbUser);
    await ctrl.updateProfile(authedReq({ unknownField: 'x' }), res, next);
    const updateCall = (prisma.user.update as jest.Mock).mock.calls[0][0];
    expect(Object.keys(updateCall.data)).toHaveLength(0);
  });
});

// ── changePassword ────────────────────────────────────────────────────────────
describe('UserController.changePassword', () => {
  it('returns 404 when user not found', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.changePassword(authedReq({ currentPassword: 'OldPass1!', newPassword: 'New1!' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns 400 for wrong current password', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(dbUser);
    await ctrl.changePassword(authedReq({ currentPassword: 'WrongPass!', newPassword: 'New1!' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('updates password and revokes tokens on success', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(dbUser);
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    (prisma.refreshToken.updateMany as jest.Mock).mockResolvedValueOnce({ count: 2 });
    await ctrl.changePassword(authedReq({ currentPassword: 'OldPass1!', newPassword: 'NewPass1!' }), res, next);
    expect(prisma.user.update).toHaveBeenCalled();
    expect(prisma.refreshToken.updateMany).toHaveBeenCalled();
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── deleteAccount ─────────────────────────────────────────────────────────────
describe('UserController.deleteAccount', () => {
  it('returns 400 for wrong password', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(dbUser);
    await ctrl.deleteAccount(authedReq({ password: 'WrongPass!' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('soft-deletes account on correct password', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(dbUser);
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.deleteAccount(authedReq({ password: 'OldPass1!' }), res, next);
    const updateCall = (prisma.user.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data).toEqual({ status: 'DELETED' });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── getNotifications ──────────────────────────────────────────────────────────
describe('UserController.getNotifications', () => {
  it('returns a list of notifications', async () => {
    const notes = [{ id: 'n1', title: 'Budget alert', body: 'Over 90%', isRead: false, createdAt: new Date() }];
    (prisma.notification.findMany as jest.Mock).mockResolvedValueOnce(notes);
    await ctrl.getNotifications(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { notifications: notes } }));
  });
});

// ── markNotificationRead ──────────────────────────────────────────────────────
describe('UserController.markNotificationRead', () => {
  it('marks a single notification read and returns 200', async () => {
    (prisma.notification.updateMany as jest.Mock).mockResolvedValueOnce({ count: 1 });
    await ctrl.markNotificationRead(authedReq({}, { id: 'n1' }), res, next);
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isRead: true } }),
    );
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── markAllNotificationsRead ──────────────────────────────────────────────────
describe('UserController.markAllNotificationsRead', () => {
  it('marks all unread notifications read', async () => {
    (prisma.notification.updateMany as jest.Mock).mockResolvedValueOnce({ count: 3 });
    await ctrl.markAllNotificationsRead(authedReq(), res, next);
    const call = (prisma.notification.updateMany as jest.Mock).mock.calls[0][0];
    expect(call.where).toMatchObject({ isRead: false });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});
