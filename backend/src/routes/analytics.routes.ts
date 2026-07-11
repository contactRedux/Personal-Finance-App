import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const ctrl = new AnalyticsController();

router.use(authenticate);

router.get('/dashboard', (req, res, next) => ctrl.getDashboard(req, res, next));
router.get('/spending-by-category', (req, res, next) => ctrl.getSpendingByCategory(req, res, next));
router.get('/income-vs-expense', (req, res, next) => ctrl.getIncomeVsExpense(req, res, next));
router.get('/net-worth-trend', (req, res, next) => ctrl.getNetWorthTrend(req, res, next));
router.get('/cash-flow', (req, res, next) => ctrl.getCashFlow(req, res, next));
router.get('/top-merchants', (req, res, next) => ctrl.getTopMerchants(req, res, next));
router.get('/spending-trend', (req, res, next) => ctrl.getSpendingTrend(req, res, next));

export default router;
