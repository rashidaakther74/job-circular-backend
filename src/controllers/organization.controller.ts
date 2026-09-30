import { Request, Response, NextFunction } from 'express';
import { OrganizationService } from '../services/organization.service';
import { sendPaginated, sendSuccess } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';

export class OrganizationController {
  public static getAllOrganizations = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await OrganizationService.getAllOrganizations(req.query);
      sendPaginated(res, result.organizations, result.pagination);
    } catch (error) {
      next(error);
    }
  };

  public static getOrganizationBySlug = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const organization = await OrganizationService.getOrganizationBySlug(req.params.slug);
      sendSuccess(res, organization);
    } catch (error) {
      next(error);
    }
  };

  public static getOrganizationJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await OrganizationService.getOrganizationJobs(
        req.params.slug,
        req.query
      );
      sendPaginated(
        res,
        result.jobs,
        result.pagination,
        `Jobs for organization '${result.organization.name}'`
      );
    } catch (error) {
      next(error);
    }
  };

  public static createOrganization = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const organization = await OrganizationService.createOrganization(
        req.body,
        req.user.id
      );
      sendSuccess(res, organization, 'Organization created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static updateOrganization = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const organization = await OrganizationService.updateOrganization(
        req.params.id,
        req.body,
        req.user.id
      );
      sendSuccess(res, organization, 'Organization updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteOrganization = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await OrganizationService.deleteOrganization(
        req.params.id,
        req.user.id
      );
      sendSuccess(res, result, 'Organization deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
