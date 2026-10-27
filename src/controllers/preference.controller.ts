import { Request, Response, NextFunction } from 'express';
import { PreferenceService } from '../services/preference.service';
import { sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class PreferenceController {
  public static getUserPreferences = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const preferences = await PreferenceService.getUserPreferences(req.user.id);
      sendSuccess(res, preferences, 'User preferences retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  public static updateUserPreferences = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await PreferenceService.updateUserPreferences(req.user.id, req.body);
      sendSuccess(res, updated, 'User preferences updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static addCategory = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await PreferenceService.addCategory(req.user.id, req.params.categoryId);
      sendSuccess(res, result, 'Category added to preferences successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static removeCategory = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await PreferenceService.removeCategory(req.user.id, req.params.categoryId);
      sendSuccess(res, result, 'Category removed from preferences successfully');
    } catch (error) {
      next(error);
    }
  };

  public static addKeyword = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await PreferenceService.addKeyword(req.user.id, req.body.keyword);
      sendSuccess(res, result, 'Keyword added to preferences successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static removeKeyword = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await PreferenceService.removeKeyword(req.user.id, req.body.keyword);
      sendSuccess(res, result, 'Keyword removed from preferences successfully');
    } catch (error) {
      next(error);
    }
  };

  public static getPersonalizedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await PreferenceService.getPersonalizedJobs(req.user.id, req.query);
      res.status(200).json({
        success: true,
        message: result.hasPreferences
          ? 'Personalized jobs retrieved successfully'
          : 'No preferences configured. Showing latest circulars.',
        data: result.jobs,
        hasPreferences: result.hasPreferences,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };
}
