import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  pushSubscriptionSchema,
  unsubscribePushSchema,
  notificationIdParamSchema,
  notificationQuerySchema,
} from '../validations/notification.schema';

const router = Router();

// Public: Get VAPID public key for browser push registration
router.get('/vapid-public-key', NotificationController.getVapidPublicKey);

// Authenticated Routes
router.use(authenticate);

// Push subscriptions
router.post(
  '/push/subscribe',
  validate(pushSubscriptionSchema),
  NotificationController.subscribePush
);
router.post(
  '/push/unsubscribe',
  validate(unsubscribePushSchema),
  NotificationController.unsubscribePush
);

// In-app notifications
router.get(
  '/',
  validate(notificationQuerySchema),
  NotificationController.getUserNotifications
);
router.patch('/read-all', NotificationController.markAllAsRead);
router.patch(
  '/:id/read',
  validate(notificationIdParamSchema),
  NotificationController.markAsRead
);

export default router;
