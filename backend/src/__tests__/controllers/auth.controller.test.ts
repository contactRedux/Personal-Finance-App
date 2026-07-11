import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { AuthController } from '../../controllers/auth.controller';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';

// Silence email/audit calls
jest.mock('../../services/email.service', () => ({
  EmailService: jest.fn().mockImplementation(() => ({
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordReset: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('../../services/audit.service', () => ({
  AuditService: jest.fn().mockImplementation(() => ({
    log: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('qrcode', () => ({ toDataURL: jest.fn().mockResolvedValue('data:image/png;base64,QR') }));

const ctrl = new AuthController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();
const req = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}, headers: Record<string, unknown> = {}) =>
  ({ body, params, headers, ip: '127.0.0.1', user: undefined } as any);

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── Fixtures ──────────────────────────────────────────────────────────────────
const activeUser = {
  id: 'u1',
  email: 'alice@example.com',
  passwordHash: bcrypt.hashSync('Password1!', 1),
  firstName: 'Alice',
  lastName: 'Smith',
  role: 'USER',
  status: 'ACTIVE',
  isMfaEnabled: false,
  mfaSecret: null,
  createdAt: new Date(),
};

// ── register ──────────────────────────────────────────────────────────────────
describe('AuthController.register', () => {
  it('returns 409 when email already exists', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(activeUser);
    await ctrl.register(req({ email: 'alice@example.com', password: 'pw', firstName: 'A', lastName: 'B' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409 }));
  });

  it('creates user and returns 201', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    (prisma.user.create as jest.Mock).mockResolvedValueOnce({ id: 'u2', email: 'bob@test.com', firstName: 'Bob', lastName: 'X', createdAt: new Date() });
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({});
    await ctrl.register(req({ email: 'bob@test.com', password: 'Password1!', firstName: 'Bob', lastName: 'X' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
  });
});

// ── login ─────────────────────────────────────────────────────────────────────
describe('AuthController.login', () => {
  it('returns 401 for unknown email', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.login(req({ email: 'ghost@test.com', password: 'pw' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('returns 401 for wrong password', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(activeUser);
    await ctrl.login(req({ email: 'alice@example.com', password: 'WrongPass!' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('returns 403 for suspended account', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...activeUser, status: 'SUSPENDED' });
    await ctrl.login(req({ email: 'alice@example.com', password: 'Password1!' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  it('returns requiresMfa:true when MFA is enabled', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...activeUser, isMfaEnabled: true });
    await ctrl.login(req({ email: 'alice@example.com', password: 'Password1!' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ requiresMfa: true }) }));
  });

  it('returns tokens on successful login', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(activeUser);
    (prisma.refreshToken.create as jest.Mock).mockResolvedValueOnce({});
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({});
    await ctrl.login(req({ email: 'alice@example.com', password: 'Password1!' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ accessToken: expect.any(String), refreshToken: expect.any(String) }),
    }));
  });
});

// ── refresh ───────────────────────────────────────────────────────────────────
describe('AuthController.refresh', () => {
  it('returns 401 when stored token not found', async () => {
    (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.refresh(req({ refreshToken: 'bad-token' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('returns 401 when token is revoked', async () => {
    (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 't1', token: 'tok', revokedAt: new Date(), expiresAt: new Date(Date.now() + 100000),
    });
    await ctrl.refresh(req({ refreshToken: 'tok' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it('returns 401 when token is expired', async () => {
    (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 't1', token: 'tok', revokedAt: null, expiresAt: new Date(Date.now() - 1000),
    });
    await ctrl.refresh(req({ refreshToken: 'tok' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });
});

// ── logout ────────────────────────────────────────────────────────────────────
describe('AuthController.logout', () => {
  it('revokes the provided refresh token and returns 200', async () => {
    (prisma.refreshToken.updateMany as jest.Mock).mockResolvedValueOnce({ count: 1 });
    await ctrl.logout(req({ refreshToken: 'tok' }), res, next);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalled();
    expect(mockStatus).toHaveBeenCalledWith(200);
  });

  it('returns 200 even without a refresh token body', async () => {
    await ctrl.logout(req({}), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── forgotPassword ────────────────────────────────────────────────────────────
describe('AuthController.forgotPassword', () => {
  it('always returns the same message regardless of whether email exists', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.forgotPassword(req({ email: 'nobody@test.com' }), res, next);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ message: expect.any(String) }) }),
    );
    expect(next).not.toHaveBeenCalled();
  });
});

// ── verifyEmail ───────────────────────────────────────────────────────────────
describe('AuthController.verifyEmail', () => {
  it('returns 400 for unknown token', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.verifyEmail(req({}, { token: 'bad-token' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('verifies email and returns 200', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ id: 'u1' });
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.verifyEmail(req({}, { token: 'u1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── setupMfa ──────────────────────────────────────────────────────────────────
describe('AuthController.setupMfa', () => {
  it('returns 404 when user not found', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    const r = { ...req(), user: { id: 'u1', email: 'a@b.com', role: 'USER' } } as any;
    await ctrl.setupMfa(r, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('generates a secret and QR code', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(activeUser);
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    const r = { ...req(), user: { id: 'u1', email: 'alice@example.com', role: 'USER' } } as any;
    await ctrl.setupMfa(r, res, next);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ secret: expect.any(String), qrCode: expect.any(String) }) }),
    );
  });
});

// ── enableMfa ─────────────────────────────────────────────────────────────────
describe('AuthController.enableMfa', () => {
  it('returns 400 when MFA secret is not set', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...activeUser, mfaSecret: null });
    const r = { ...req({ otp: '123456' }), user: { id: 'u1', email: 'a@b.com', role: 'USER' } } as any;
    await ctrl.enableMfa(r, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('returns 400 for an invalid OTP', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...activeUser, mfaSecret: 'SECRET' });
    jest.spyOn(authenticator, 'verify').mockReturnValueOnce(false);
    const r = { ...req({ otp: '000000' }), user: { id: 'u1', email: 'a@b.com', role: 'USER' } } as any;
    await ctrl.enableMfa(r, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('enables MFA for a valid OTP', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...activeUser, mfaSecret: 'SECRET' });
    jest.spyOn(authenticator, 'verify').mockReturnValueOnce(true);
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({});
    const r = { ...req({ otp: '123456' }), user: { id: 'u1', email: 'a@b.com', role: 'USER' } } as any;
    await ctrl.enableMfa(r, res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});
