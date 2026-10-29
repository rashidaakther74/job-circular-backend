import { Request, Response, NextFunction } from 'express';
import { JobService } from '../services/job.service';
import { UserService } from '../services/user.service';
import { sendPaginated, sendSuccess } from '../utils/response';
import { UnauthorizedError, BadRequestError } from '../utils/errors';

export class AdminController {
  // === JOB OPERATIONS ===
  public static getAdminJobs = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await JobService.getAdminJobs(req.query);
      sendPaginated(res, result.jobs, result.pagination);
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
      const job = await JobService.getJobById(req.params.id);
      sendSuccess(res, job);
    } catch (error) {
      next(error);
    }
  };

  public static createJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const job = await JobService.createJob(req.body, req.user.id);
      sendSuccess(res, job, 'Job circular created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static updateJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const job = await JobService.updateJob(req.params.id, req.body, req.user.id);
      sendSuccess(res, job, 'Job circular updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await JobService.deleteJob(req.params.id, req.user.id);
      sendSuccess(res, result, 'Job circular deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  public static publishJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const job = await JobService.publishJob(req.params.id, req.user.id);
      sendSuccess(res, job, 'Job circular published successfully');
    } catch (error) {
      next(error);
    }
  };

  public static unpublishJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const job = await JobService.unpublishJob(req.params.id, req.user.id);
      sendSuccess(res, job, 'Job circular moved to drafts');
    } catch (error) {
      next(error);
    }
  };

  public static closeJob = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const job = await JobService.closeJob(req.params.id, req.user.id);
      sendSuccess(res, job, 'Job circular closed');
    } catch (error) {
      next(error);
    }
  };

  // === ATTACHMENT OPERATIONS ===
  public static addAttachment = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const attachment = await JobService.addAttachment(
        req.params.jobId,
        req.body,
        req.user.id
      );
      sendSuccess(res, attachment, 'Attachment added successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  public static deleteAttachment = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await JobService.deleteAttachment(
        req.params.jobId,
        req.params.attachmentId,
        req.user.id
      );
      sendSuccess(res, result, 'Attachment deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  // === USER ADMINISTRATION ===
  public static getAllUsers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await UserService.getAllUsers(req.query);
      sendPaginated(res, result.users, result.pagination);
    } catch (error) {
      next(error);
    }
  };

  public static getUserById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = await UserService.getUserById(req.params.id);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  };

  public static updateUserRole = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const user = await UserService.updateUserRole(
        req.params.id,
        req.body.role,
        req.user.id
      );
      sendSuccess(res, user, 'User role updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static updateUserStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const user = await UserService.updateUserStatus(
        req.params.id,
        req.body.isActive,
        req.user.id
      );
      sendSuccess(res, user, 'User status updated successfully');
    } catch (error) {
      next(error);
    }
  };

  public static deleteUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError();

  
      if (req.user.id === req.params.id) {
        throw new BadRequestError('You cannot delete your own account');
      }

      const result = await UserService.deleteUser(req.params.id, req.user.id);
      sendSuccess(res, result, 'User deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}