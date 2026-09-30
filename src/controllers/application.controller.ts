import { Request, Response, NextFunction } from 'express';
import { ApplicationService } from '../services/application.service';
import { sendPaginated, sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class ApplicationController {
  public static getUserApplications = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ApplicationService.getUserApplications(req.user.id, req.query);
      sendPaginated(res, result.applications, result.pagination);
    } catch (error) {
      next(error);
    }
  };

  public static getApplicationById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const application = await ApplicationService.getApplicationById(
        req.params.id,
        req.user.id
      );
      sendSuccess(res, application);
    } catch (error) {
      next(error);
    }
  };

  public static createApplication = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const application = await ApplicationService.createApplication(
        req.user.id,
        req.body
      );
      sendSuccess(res, application, 'Application tracking created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static updateApplication = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const application = await ApplicationService.updateApplication(
        req.params.id,
        req.user.id,
        req.body
      );
      sendSuccess(res, application, 'Application tracking updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteApplication = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ApplicationService.deleteApplication(
        req.params.id,
        req.user.id
      );
      sendSuccess(res, result, 'Application tracking deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
