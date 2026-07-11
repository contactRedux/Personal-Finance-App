import { CategoryController } from '../../controllers/category.controller';
import { prisma } from '../../config/database';

const ctrl = new CategoryController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}) =>
  ({ body, params, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

const sysCategory  = { id: 'cat0', name: 'Food', type: 'EXPENSE', isSystem: true, userId: null };
const userCategory = { id: 'cat1', name: 'Gym', type: 'EXPENSE', isSystem: false, userId: 'u1' };

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

describe('CategoryController.list', () => {
  it('returns system and user categories', async () => {
    (prisma.category.findMany as jest.Mock).mockResolvedValueOnce([sysCategory, userCategory]);
    await ctrl.list(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ data: { categories: [sysCategory, userCategory] } }),
    );
  });
});

describe('CategoryController.create', () => {
  it('creates a category owned by the current user', async () => {
    (prisma.category.create as jest.Mock).mockResolvedValueOnce(userCategory);
    await ctrl.create(authedReq({ name: 'Gym', type: 'EXPENSE' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
    expect(prisma.category.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: 'u1', isSystem: false }) }),
    );
  });
});

describe('CategoryController.update', () => {
  it('returns 404 when category not found or is a system category', async () => {
    (prisma.category.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.update(authedReq({ name: 'New Name' }, { id: 'cat99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('updates the category', async () => {
    (prisma.category.findFirst as jest.Mock).mockResolvedValueOnce(userCategory);
    (prisma.category.update as jest.Mock).mockResolvedValueOnce({ ...userCategory, name: 'New Gym' });
    await ctrl.update(authedReq({ name: 'New Gym' }, { id: 'cat1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('CategoryController.delete', () => {
  it('returns 404 when category not found', async () => {
    (prisma.category.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.delete(authedReq({}, { id: 'cat99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('deletes the category and returns 200', async () => {
    (prisma.category.findFirst as jest.Mock).mockResolvedValueOnce(userCategory);
    (prisma.category.delete as jest.Mock).mockResolvedValueOnce({});
    await ctrl.delete(authedReq({}, { id: 'cat1' }), res, next);
    expect(prisma.category.delete).toHaveBeenCalledWith({ where: { id: 'cat1' } });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});
