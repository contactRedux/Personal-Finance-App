import { Router } from 'express';
import { body } from 'express-validator';
import { BudgetController } from '../controllers/budget.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const ctrl = new BudgetController();

router.use(authenticate);

router.get('/', (req, res, next) => ctrl.list(req, res, next));

router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('period').isIn(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM']),
    body('startDate').isISO8601(),
    body('items').isArray({ min: 1 }),
  ],
  validate,
  (req, res, next) => ctrl.create(req, res, next),
);

router.get('/:id', (req, res, next) => ctrl.getById(req, res, next));
router.patch('/:id', (req, res, next) => ctrl.update(req, res, next));
router.delete('/:id', (req, res, next) => ctrl.delete(req, res, next));
router.get('/:id/progress', (req, res, next) => ctrl.getProgress(req, res, next));

export default router;
