import { sendSuccess, paginate } from '../../utils/response';

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const mockRes = { status: mockStatus } as any;

beforeEach(() => {
  mockJson.mockClear();
  mockStatus.mockClear();
  mockStatus.mockReturnValue({ json: mockJson });
});

describe('sendSuccess', () => {
  it('sends 200 with data by default', () => {
    sendSuccess(mockRes, { foo: 'bar' });
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith({ success: true, data: { foo: 'bar' } });
  });

  it('uses the provided status code', () => {
    sendSuccess(mockRes, { id: 1 }, 201);
    expect(mockStatus).toHaveBeenCalledWith(201);
  });

  it('includes meta when provided', () => {
    sendSuccess(mockRes, { items: [] }, 200, { total: 0, page: 1 });
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ meta: { total: 0, page: 1 } }),
    );
  });

  it('omits meta when not provided', () => {
    sendSuccess(mockRes, { x: 1 });
    expect(mockJson).toHaveBeenCalledWith({ success: true, data: { x: 1 } });
  });
});

describe('paginate', () => {
  it('calculates totalPages correctly', () => {
    expect(paginate(1, 20, 40).totalPages).toBe(2);
    expect(paginate(1, 20, 1).totalPages).toBe(1);
    expect(paginate(1, 20, 0).totalPages).toBe(0);
  });

  it('sets hasNext when more pages exist', () => {
    expect(paginate(1, 20, 40).hasNext).toBe(true);
    expect(paginate(2, 20, 40).hasNext).toBe(false);
  });

  it('sets hasPrev when on page > 1', () => {
    expect(paginate(1, 20, 40).hasPrev).toBe(false);
    expect(paginate(2, 20, 40).hasPrev).toBe(true);
  });

  it('returns page and limit passthrough', () => {
    const result = paginate(3, 10, 100);
    expect(result.page).toBe(3);
    expect(result.limit).toBe(10);
    expect(result.total).toBe(100);
  });

  it('handles 0 total', () => {
    const result = paginate(1, 20, 0);
    expect(result.totalPages).toBe(0);
    expect(result.hasNext).toBe(false);
    expect(result.hasPrev).toBe(false);
  });
});
