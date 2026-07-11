import { validate } from '../../middleware/validate.middleware';
import { validationResult } from 'express-validator';
import { AppError } from '../../utils/AppError';

jest.mock('express-validator', () => ({
  validationResult: jest.fn(),
}));

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();
const req = {} as any;

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

describe('validate middleware', () => {
  it('calls next() with no args when there are no validation errors', () => {
    (validationResult as unknown as jest.Mock).mockReturnValueOnce({
      isEmpty: () => true,
      array: () => [],
    });
    validate(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('calls next(AppError 422) when there are validation errors', () => {
    (validationResult as unknown as jest.Mock).mockReturnValueOnce({
      isEmpty: () => false,
      array: () => [{ msg: 'Email is required' }, { msg: 'Password too short' }],
    });
    validate(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(AppError));
    expect((next.mock.calls[0][0] as AppError).statusCode).toBe(422);
    expect((next.mock.calls[0][0] as AppError).message).toContain('Email is required');
  });

  it('concatenates multiple error messages with a comma', () => {
    (validationResult as unknown as jest.Mock).mockReturnValueOnce({
      isEmpty: () => false,
      array: () => [{ msg: 'Field A required' }, { msg: 'Field B required' }],
    });
    validate(req, res, next);
    const err = next.mock.calls[0][0] as AppError;
    expect(err.message).toBe('Field A required, Field B required');
  });
});
