import { authenticate, requireAdmin } from '../../middleware/auth.middleware';
import { prisma } from '../../config/database';
import { signAccessToken } from '../../utils/jwt';
import { AppError } from '../../utils/AppError';

const mockNext = jest.fn();
const mockRes = {} as any;

const validUser = {
  id: 'user-1',
  email: 'alice@example.com',
  role: 'USER',
  status: 'ACTIVE',
};

beforeEach(() => {
  mockNext.mockClear();
  (prisma.user.findUnique as jest.Mock).mockReset();
});

describe('authenticate', () => {
  it('calls next(AppError 401) when Authorization header is missing', async () => {
    const req = { headers: {} } as any;
    await authenticate(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(401);
  });

  it('calls next(AppError 401) when header does not start with Bearer', async () => {
    const req = { headers: { authorization: 'Basic abc123' } } as any;
    await authenticate(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(401);
  });

  it('calls next(AppError 401) for a malformed JWT', async () => {
    const req = { headers: { authorization: 'Bearer not.a.jwt' } } as any;
    await authenticate(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(401);
  });

  it('calls next(AppError 401) when user does not exist in DB', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null);
    const token = signAccessToken({ sub: 'ghost-id', email: 'ghost@test.com', role: 'USER' });
    const req = { headers: { authorization: `Bearer ${token}` } } as any;
    await authenticate(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(401);
  });

  it('calls next(AppError 401) when user status is SUSPENDED', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({ ...validUser, status: 'SUSPENDED' });
    const token = signAccessToken({ sub: validUser.id, email: validUser.email, role: validUser.role });
    const req = { headers: { authorization: `Bearer ${token}` } } as any;
    await authenticate(req, mockRes, mockNext);
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(401);
  });

  it('attaches user to req and calls next() for a valid token', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(validUser);
    const token = signAccessToken({ sub: validUser.id, email: validUser.email, role: validUser.role });
    const req = { headers: { authorization: `Bearer ${token}` } } as any;
    await authenticate(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(); // called with no args = success
    expect(req.user).toEqual({ id: validUser.id, email: validUser.email, role: validUser.role });
  });
});

describe('requireAdmin', () => {
  it('calls next(AppError 403) when user role is USER', () => {
    const req = { user: { id: '1', email: 'a@b.com', role: 'USER' } } as any;
    requireAdmin(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(403);
  });

  it('calls next() with no args for ADMIN role', () => {
    const req = { user: { id: '1', email: 'a@b.com', role: 'ADMIN' } } as any;
    requireAdmin(req, mockRes, mockNext);
    expect(mockNext).toHaveBeenCalledWith();
  });

  it('calls next(AppError 403) when user is undefined', () => {
    const req = {} as any;
    requireAdmin(req, mockRes, mockNext);
    expect((mockNext.mock.calls[0][0] as AppError).statusCode).toBe(403);
  });
});
