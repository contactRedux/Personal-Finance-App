import { Router } from 'express';
import { body } from 'express-validator';
import { AccountController } from '../controllers/account.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const ctrl = new AccountController();

router.use(authenticate);

router.get('/', (req, res, next) => ctrl.list(req, res, next));

router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('type').isIn(['CHECKING', 'SAVINGS', 'CREDIT_CARD', 'INVESTMENT', 'LOAN', 'MORTGAGE', 'CASH', 'OTHER']),
    body('balance').isFloat().optional(),
    body('currency').isLength({ min: 3, max: 3 }).optional(),
  ],
  validate,
  (req, res, next) => ctrl.create(req, res, next),
);

router.get('/:id', (req, res, next) => ctrl.getById(req, res, next));
router.patch('/:id', (req, res, next) => ctrl.update(req, res, next));
router.delete('/:id', (req, res, next) => ctrl.delete(req, res, next));
router.get('/:id/balance-history', (req, res, next) => ctrl.getBalanceHistory(req, res, next));

// Plaid
router.post('/plaid/link-token', (req, res, next) => ctrl.createPlaidLinkToken(req, res, next));
router.post('/plaid/exchange', [body('publicToken').notEmpty()], validate, (req, res, next) => ctrl.exchangePlaidPublicToken(req, res, next));
router.post('/:id/plaid/sync', (req, res, next) => ctrl.syncPlaidTransactions(req, res, next));

export default router;
