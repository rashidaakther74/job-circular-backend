import { Request, Response, NextFunction } from 'express';
import { JobService } from '../services/job.service';
import { sendPaginated, sendSuccess } from '../utils/response';

export class JobController {
  public static getPublicJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await JobService.getPublicJobs(req.query, req.user?.id);
      sendPaginated(res, result.jobs, result.pagination);
    } catch (error) {
      next(error);
    }
  };

  public static getJobBySlug = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const identifier = req.params.slug || req.params.id;
      const userIp = req.ip || req.socket.remoteAddress;
      const result = await JobService.getPublicJobBySlugOrId(identifier, {
        userIp,
        userId: req.user?.id,
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  };

  public static getJobById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id;
      const userIp = req.ip || req.socket.remoteAddress;
      const result = await JobService.getPublicJobBySlugOrId(id, {
        userIp,
        userId: req.user?.id,
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  };

  public static getRelatedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id;
      const related = await JobService.getRelatedJobs(id);
      sendSuccess(res, related);
    } catch (error) {
      next(error);
    }
  };
}
