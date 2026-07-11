import { Router } from 'express';
import { body } from 'express-validator';
import { UserController } from '../controllers/user.controller';
import { CategoryController } from '../controllers/category.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
const userCtrl = new UserController();
const catCtrl = new CategoryController();

router.use(authenticate);

// Profile
router.get('/me', (req, res, next) => userCtrl.getProfile(req, res, next));
router.patch('/me', (req, res, next) => userCtrl.updateProfile(req, res, next));
router.post(
  '/me/change-password',
  [body('currentPassword').notEmpty(), body('newPassword').isLength({ min: 8 })],
  validate,
  (req, res, next) => userCtrl.changePassword(req, res, next),
);
router.delete('/me', [body('password').notEmpty()], validate, (req, res, next) => userCtrl.deleteAccount(req, res, next));

// Notifications
router.get('/me/notifications', (req, res, next) => userCtrl.getNotifications(req, res, next));
router.patch('/me/notifications/:id/read', (req, res, next) => userCtrl.markNotificationRead(req, res, next));
router.post('/me/notifications/read-all', (req, res, next) => userCtrl.markAllNotificationsRead(req, res, next));

// Categories
router.get('/categories', (req, res, next) => catCtrl.list(req, res, next));
router.post('/categories', [body('name').trim().notEmpty(), body('type').isIn(['INCOME', 'EXPENSE', 'TRANSFER'])], validate, (req, res, next) => catCtrl.create(req, res, next));
router.patch('/categories/:id', (req, res, next) => catCtrl.update(req, res, next));
router.delete('/categories/:id', (req, res, next) => catCtrl.delete(req, res, next));

export default router;
