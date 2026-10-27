import webpush from 'web-push';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { NotFoundError } from '../utils/errors';
import { formatPagination, getPaginationParams, RawPaginationQuery } from '../utils/pagination';

// Configure Web Push with VAPID details if configured
if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

export interface NotificationQuery extends RawPaginationQuery {
  unreadOnly?: boolean;
}

export class NotificationService {
  /**
   * Return the public VAPID key so frontend Service Worker can subscribe
   */
  public static getVapidPublicKey(): string {
    return env.VAPID_PUBLIC_KEY;
  }

  /**
   * Save or update a browser push subscription for a user
   */
  public static async subscribePush(
    userId: string,
    subscription: PushSubscriptionInput
  ) {
    const { endpoint, keys, userAgent } = subscription;

    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
      update: {
        userId,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
    });

    return saved;
  }

  /**
   * Remove a push subscription when user disables notifications
   */
  public static async unsubscribePush(userId: string, endpoint: string) {
    const existing = await prisma.pushSubscription.findFirst({
      where: { userId, endpoint },
    });

    if (!existing) {
      throw new NotFoundError('Push subscription not found');
    }

    await prisma.pushSubscription.delete({
      where: { id: existing.id },
    });

    return { endpoint, removed: true };
  }

  /**
   * Fetch in-app notifications for the user with pagination and unread count
   */
  public static async getUserNotifications(
    userId: string,
    query: NotificationQuery
  ) {
    const { page, limit, skip } = getPaginationParams(query);

    const where: { userId: string; isRead?: boolean } = { userId };
    if (query.unreadOnly) {
      where.isRead = false;
    }

    const [total, unreadCount, notifications] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          job: {
            select: {
              id: true,
              title: true,
              slug: true,
              organization: {
                select: { name: true, logo: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      notifications,
      unreadCount,
      pagination: formatPagination(total, page, limit),
    };
  }

  /**
   * Mark a single notification as read
   */
  public static async markAsRead(userId: string, notificationId: string) {
    const notification = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundError('Notification not found');
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return updated;
  }

  /**
   * Mark all notifications as read for current user
   */
  public static async markAllAsRead(userId: string) {
    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return { markedCount: result.count };
  }

  /**
   * Send a Web Push notification to all active devices of a user
   */
  public static async sendPushToUser(
    userId: string,
    payload: {
      title: string;
      body: string;
      url?: string;
      icon?: string;
      tag?: string;
    }
  ) {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (subscriptions.length === 0) return;

    const pushPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/',
      icon: payload.icon || '/icon-192x192.png',
      badge: '/badge-72x72.png',
      tag: payload.tag || 'job-alert',
      timestamp: Date.now(),
    });

    const sendPromises = subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          pushPayload
        );
      } catch (error: any) {
        // If subscription is expired or unsubscribed, remove it from DB
        if (error.statusCode === 404 || error.statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: sub.id } })
            .catch(() => {});
        } else {
          console.error(
            `⚠️ Failed to send web push to subscription ${sub.id}:`,
            error.message || error
          );
        }
      }
    });

    await Promise.allSettled(sendPromises);
  }
}
