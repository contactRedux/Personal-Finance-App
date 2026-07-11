import { AppError } from '../../utils/AppError';

describe('AppError', () => {
  it('creates an error with message and status code', () => {
    const err = new AppError('Not found', 404);
    expect(err.message).toBe('Not found');
    expect(err.statusCode).toBe(404);
    expect(err.isOperational).toBe(true);
  });

  it('defaults statusCode to 500', () => {
    const err = new AppError('Server exploded');
    expect(err.statusCode).toBe(500);
  });

  it('defaults isOperational to true', () => {
    const err = new AppError('oops', 400);
    expect(err.isOperational).toBe(true);
  });

  it('allows isOperational to be set false', () => {
    const err = new AppError('fatal', 500, false);
    expect(err.isOperational).toBe(false);
  });

  it('is an instance of Error', () => {
    const err = new AppError('test', 400);
    expect(err).toBeInstanceOf(Error);
  });

  it('is an instance of AppError', () => {
    const err = new AppError('test', 400);
    expect(err).toBeInstanceOf(AppError);
  });

  it('captures a stack trace', () => {
    const err = new AppError('trace test', 400);
    expect(err.stack).toBeDefined();
  });
});
