import { Request, Response, NextFunction } from 'express';
import { AnalyticsService } from '../services/analytics.service';
import { sendSuccess } from '../utils/response';

export class AnalyticsController {
  public static getOverview = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const overview = await AnalyticsService.getOverview();
      sendSuccess(res, overview);
    } catch (error) {
      next(error);
    }
  };
}
