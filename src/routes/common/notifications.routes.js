import { Router } from 'express';
import { authenticateUser } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { listNotificationsSchema } from '../../validators/notification.validator.js';
import * as controller from '../../controllers/notification.controller.js';

const router = Router();

router.use(authenticateUser);
router.get('/', validateRequest(listNotificationsSchema, 'query'), controller.listMine);
router.get('/unread-count', controller.unreadCount);
router.patch('/read-all', controller.markAllRead);
router.patch('/:notificationId/read', controller.markRead);
router.delete('/:notificationId', controller.remove);

export default router;
