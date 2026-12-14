import { ApiError } from '../../utils/ApiError.js';
import * as notificationRepo from '../../repositories/notification.repository.js';
import { emitToUser } from '../socket/index.js';

const emitCreated = (notification) => {
  emitToUser(notification.userId, 'notification:new', notification);
};

export const createNotification = async ({ userId, type, title, message, actionUrl, metadata }) => {
  const notification = await notificationRepo.create({
    userId, type, title, message,
    actionUrl: actionUrl ?? null,
    metadata: metadata ?? undefined,
  });
  emitCreated(notification);
  return notification;
};

export const createNotifications = async ({ userIds, ...notification }) => {
  const uniqueUserIds = [...new Set(userIds)];
  const created = await notificationRepo.createManyForUsers({ userIds: uniqueUserIds, notification });
  created.forEach(emitCreated);
  return created;
};

// A notification failure must never roll back an already-completed business action.
export const notifySafely = async (payload) => {
  try {
    return await createNotification(payload);
  } catch (error) {
    console.error('[notification] Failed to create notification:', error?.message);
    return null;
  }
};

export const notifyManySafely = async (payload) => {
  try {
    return await createNotifications(payload);
  } catch (error) {
    console.error('[notification] Failed to create notifications:', error?.message);
    return [];
  }
};

export const notifyAdminsSafely = async (notification) => {
  try {
    const userIds = await notificationRepo.findActiveAdminIds();
    return await createNotifications({ userIds, ...notification });
  } catch (error) {
    console.error('[notification] Failed to notify admins:', error?.message);
    return [];
  }
};

export const listMyNotifications = ({ userId, query }) =>
  notificationRepo.listForUser({ userId, ...query });

export const getUnreadCount = async (userId) => ({
  unreadCount: await notificationRepo.countUnread(userId),
});

export const markNotificationRead = async ({ userId, notificationId }) => {
  const existing = await notificationRepo.findForUser(notificationId, userId);
  if (!existing) throw ApiError.notFound('Notification not found.');
  if (!existing.readAt) await notificationRepo.markRead(notificationId, userId);
  return notificationRepo.findForUser(notificationId, userId);
};

export const markAllNotificationsRead = async (userId) => {
  const result = await notificationRepo.markAllRead(userId);
  return { updatedCount: result.count };
};

export const deleteNotification = async ({ userId, notificationId }) => {
  const result = await notificationRepo.remove(notificationId, userId);
  if (!result.count) throw ApiError.notFound('Notification not found.');
  return { deleted: true };
};

