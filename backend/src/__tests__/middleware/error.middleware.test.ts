import { errorHandler } from '../../middleware/error.middleware';
import { AppError } from '../../utils/AppError';

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const mockRes = { status: mockStatus } as any;
const mockReq = { url: '/test', method: 'GET' } as any;
const mockNext = jest.fn();

beforeEach(() => {
  mockJson.mockClear();
  mockStatus.mockClear();
  mockNext.mockClear();
  mockStatus.mockReturnValue({ json: mockJson });
});

describe('errorHandler', () => {
  it('responds with AppError status and message', () => {
    const err = new AppError('Resource not found', 404);
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockStatus).toHaveBeenCalledWith(404);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, message: 'Resource not found' }),
    );
  });

  it('includes stack in non-production', () => {
    process.env.NODE_ENV = 'test';
    const err = new AppError('bad', 400);
    errorHandler(err, mockReq, mockRes, mockNext);
    const body = mockJson.mock.calls[0][0];
    expect(body.stack).toBeDefined();
  });

  it('returns 500 for unknown errors', () => {
    const err = new Error('Something crashed');
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockStatus).toHaveBeenCalledWith(500);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, message: 'An internal server error occurred' }),
    );
  });

  it('does not expose internal error message for unknown errors', () => {
    const err = new Error('SECRET DB password is abc123');
    errorHandler(err, mockReq, mockRes, mockNext);
    const body = mockJson.mock.calls[0][0];
    expect(body.message).toBe('An internal server error occurred');
    expect(body.message).not.toContain('abc123');
  });

  it('handles AppError with 401', () => {
    const err = new AppError('Unauthorized', 401);
    errorHandler(err, mockReq, mockRes, mockNext);
    expect(mockStatus).toHaveBeenCalledWith(401);
  });
});
