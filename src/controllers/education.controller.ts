import { Request, Response, NextFunction } from 'express';
import { EducationService } from '../services/education.service';
import { sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class EducationController {
  public static getAllEducationLevels = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const levels = await EducationService.getAllEducationLevels();
      sendSuccess(res, levels);
    } catch (error) {
      next(error);
    }
  };

  public static createEducationLevel = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const level = await EducationService.createEducationLevel(req.body, req.user.id);
      sendSuccess(res, level, 'Education level created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static updateEducationLevel = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const level = await EducationService.updateEducationLevel(
        req.params.id,
        req.body,
        req.user.id
      );
      sendSuccess(res, level, 'Education level updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteEducationLevel = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await EducationService.deleteEducationLevel(
        req.params.id,
        req.user.id
      );
      sendSuccess(res, result, 'Education level deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
