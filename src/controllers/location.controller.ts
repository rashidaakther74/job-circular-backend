import { Request, Response, NextFunction } from 'express';
import { LocationService } from '../services/location.service';
import { sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class LocationController {
  public static getAllLocations = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const locations = await LocationService.getAllLocations();
      sendSuccess(res, locations);
    } catch (error) {
      next(error);
    }
  };

  public static createLocation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const location = await LocationService.createLocation(req.body, req.user.id);
      sendSuccess(res, location, 'Location created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static updateLocation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const location = await LocationService.updateLocation(
        req.params.id,
        req.body,
        req.user.id
      );
      sendSuccess(res, location, 'Location updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteLocation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await LocationService.deleteLocation(req.params.id, req.user.id);
      sendSuccess(res, result, 'Location deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
