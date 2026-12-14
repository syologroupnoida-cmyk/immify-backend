import prisma from '../config/db.js';

export const create = (data) => prisma.notification.create({ data });

export const createManyForUsers = async ({ userIds, notification }) => {
  if (!userIds.length) return [];
  return prisma.$transaction(userIds.map((userId) =>
    prisma.notification.create({ data: { ...notification, userId } })));
};

export const listForUser = async ({ userId, unreadOnly, type, take, skip }) => {
  const where = {
    userId,
    ...(unreadOnly && { readAt: null }),
    ...(type && { type }),
  };
  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, total, unreadCount, take, skip };
};

export const countUnread = (userId) =>
  prisma.notification.count({ where: { userId, readAt: null } });

export const markRead = (id, userId) => prisma.notification.updateMany({
  where: { id, userId, readAt: null },
  data: { readAt: new Date() },
});

export const findForUser = (id, userId) =>
  prisma.notification.findFirst({ where: { id, userId } });

export const markAllRead = (userId) => prisma.notification.updateMany({
  where: { userId, readAt: null },
  data: { readAt: new Date() },
});

export const remove = (id, userId) =>
  prisma.notification.deleteMany({ where: { id, userId } });

export const findActiveAdminIds = async () => {
  const users = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, isActive: true },
    select: { id: true },
  });
  return users.map(({ id }) => id);
};
