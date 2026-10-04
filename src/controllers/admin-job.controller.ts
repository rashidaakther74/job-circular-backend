import { Request, Response, NextFunction } from 'express';
import * as adminJobService from '../services/admin-job.service';
import { sendSuccess } from '../utils/response';

export const createJob = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id as string;
    const job = await adminJobService.createJob(req.body, userId);
    sendSuccess(res, job, 'Job created successfully', 201);
  } catch (error) {
    next(error);
  }
};

export const updateJob = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id as string;
    const { id } = req.params;
    const job = await adminJobService.updateJob(id, req.body, userId);
    sendSuccess(res, job, 'Job updated successfully', 200);
  } catch (error) {
    next(error);
  }
};

export const getAllJobs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await adminJobService.getAllJobs(req.query);
    // Standardize response for pagination if needed
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Jobs fetched successfully',
      ...result, // Spreads data and meta
    });
  } catch (error) {
    next(error);
  }
};

export const getJobById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const job = await adminJobService.getJobById(id);
    sendSuccess(res, job, 'Job details fetched successfully', 200);
  } catch (error) {
    next(error);
  }
};

export const deleteJob = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await adminJobService.deleteJob(id);
    sendSuccess(res, null, 'Job deleted successfully', 200);
  } catch (error) {
    next(error);
  }
};
