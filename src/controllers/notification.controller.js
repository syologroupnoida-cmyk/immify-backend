import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as notificationService from '../services/notification/index.js';

export const listMine = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Notifications retrieved.',
  data: await notificationService.listMyNotifications({ userId: req.user.id, query: req.query }),
}));

export const unreadCount = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Unread notification count retrieved.',
  data: await notificationService.getUnreadCount(req.user.id),
}));

export const markRead = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Notification marked as read.',
  data: await notificationService.markNotificationRead({
    userId: req.user.id,
    notificationId: req.params.notificationId,
  }),
}));

export const markAllRead = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'All notifications marked as read.',
  data: await notificationService.markAllNotificationsRead(req.user.id),
}));

export const remove = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Notification deleted.',
  data: await notificationService.deleteNotification({
    userId: req.user.id,
    notificationId: req.params.notificationId,
  }),
}));
