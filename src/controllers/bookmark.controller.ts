import { Request, Response, NextFunction } from 'express';
import { BookmarkService } from '../services/bookmark.service';
import { sendPaginated, sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class BookmarkController {
  public static saveJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const jobId = req.params.jobId;
      const saved = await BookmarkService.saveJob(req.user.id, jobId);
      sendSuccess(res, saved, 'Job bookmarked successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static removeJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const jobId = req.params.jobId;
      const result = await BookmarkService.removeJob(req.user.id, jobId);
      sendSuccess(res, result, 'Job bookmark removed successfully');
    } catch (error) {
      next(error);
    }
  };

  public static getUserSavedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await BookmarkService.getUserSavedJobs(req.user.id, req.query);
      sendPaginated(res, result.savedJobs, result.pagination);
    } catch (error) {
      next(error);
    }
  };
}
