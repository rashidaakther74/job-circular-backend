import { Request, Response, NextFunction } from 'express';
import { NotificationService } from '../services/notification.service';
import { sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class NotificationController {
  public static getVapidPublicKey = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const publicKey = NotificationService.getVapidPublicKey();
      sendSuccess(res, { publicKey }, 'VAPID public key retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public static subscribePush = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await NotificationService.subscribePush(req.user.id, req.body);
      sendSuccess(res, result, 'Subscribed to push notifications successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static unsubscribePush = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await NotificationService.unsubscribePush(req.user.id, req.body.endpoint);
      sendSuccess(res, result, 'Unsubscribed from push notifications successfully');
    } catch (error) {
      next(error);
    }
  };

  public static getUserNotifications = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await NotificationService.getUserNotifications(req.user.id, req.query);
      res.status(200).json({
        success: true,
        message: 'Notifications retrieved successfully',
        data: {
          notifications: result.notifications,
          unreadCount: result.unreadCount,
          pagination: result.pagination,
        },
        notifications: result.notifications,
        unreadCount: result.unreadCount,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  public static markAsRead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await NotificationService.markAsRead(req.user.id, req.params.id);
      sendSuccess(res, result, 'Notification marked as read');
    } catch (error) {
      next(error);
    }
  };

  public static markAllAsRead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await NotificationService.markAllAsRead(req.user.id);
      sendSuccess(res, result, 'All notifications marked as read');
    } catch (error) {
      next(error);
    }
  };
}
