import { Router } from 'express';
import { body } from 'express-validator';
import { TransactionController } from '../controllers/transaction.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const ctrl = new TransactionController();

router.use(authenticate);

router.get('/', (req, res, next) => ctrl.list(req, res, next));

router.post(
  '/',
  [
    body('accountId').notEmpty(),
    body('amount').isFloat({ min: 0.01 }),
    body('date').isISO8601(),
    body('name').trim().notEmpty(),
    body('type').isIn(['DEBIT', 'CREDIT', 'TRANSFER']),
  ],
  validate,
  (req, res, next) => ctrl.create(req, res, next),
);

router.get('/:id', (req, res, next) => ctrl.getById(req, res, next));
router.patch('/:id', (req, res, next) => ctrl.update(req, res, next));
router.delete('/:id', (req, res, next) => ctrl.delete(req, res, next));
router.post('/:id/flag', (req, res, next) => ctrl.flag(req, res, next));
router.post('/:id/split', [body('splits').isArray({ min: 2 })], validate, (req, res, next) => ctrl.splitTransaction(req, res, next));
router.post('/bulk/categorize', [body('transactionIds').isArray({ min: 1 }), body('categoryId').notEmpty()], validate, (req, res, next) => ctrl.bulkCategorize(req, res, next));

export default router;
