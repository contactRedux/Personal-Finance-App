import { Router } from 'express';
import { body, query } from 'express-validator';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const ctrl = new AuthController();

router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
  ],
  validate,
  (req, res, next) => ctrl.register(req, res, next),
);

router.post(
  '/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  validate,
  (req, res, next) => ctrl.login(req, res, next),
);

router.post(
  '/mfa/verify',
  [body('userId').notEmpty(), body('otp').isLength({ min: 6, max: 6 })],
  validate,
  (req, res, next) => ctrl.verifyMfa(req, res, next),
);

router.post(
  '/refresh',
  [body('refreshToken').notEmpty()],
  validate,
  (req, res, next) => ctrl.refresh(req, res, next),
);

router.post('/logout', authenticate, (req, res, next) => ctrl.logout(req, res, next));

router.get('/mfa/setup', authenticate, (req, res, next) => ctrl.setupMfa(req, res, next));

router.post(
  '/mfa/enable',
  authenticate,
  [body('otp').isLength({ min: 6, max: 6 })],
  validate,
  (req, res, next) => ctrl.enableMfa(req, res, next),
);

router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail()],
  validate,
  (req, res, next) => ctrl.forgotPassword(req, res, next),
);

router.get('/verify-email/:token', (req, res, next) => ctrl.verifyEmail(req, res, next));

export default router;
