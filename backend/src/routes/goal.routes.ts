import { Router } from 'express';
import { body } from 'express-validator';
import { GoalController } from '../controllers/goal.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const ctrl = new GoalController();

router.use(authenticate);

router.get('/', (req, res, next) => ctrl.list(req, res, next));

router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('targetAmount').isFloat({ min: 1 }),
  ],
  validate,
  (req, res, next) => ctrl.create(req, res, next),
);

router.get('/:id', (req, res, next) => ctrl.getById(req, res, next));
router.patch('/:id', (req, res, next) => ctrl.update(req, res, next));
router.delete('/:id', (req, res, next) => ctrl.delete(req, res, next));

router.post(
  '/:id/contributions',
  [body('amount').isFloat({ min: 0.01 })],
  validate,
  (req, res, next) => ctrl.addContribution(req, res, next),
);

export default router;
