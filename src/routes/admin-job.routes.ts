import { Router } from 'express';
import * as adminJobController from '../controllers/admin-job.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createJobSchema, updateJobSchema } from '../validations/job.schema';

const router = Router();

// Apply authentication and authorization to all admin job routes
router.use(authenticate);
router.use(requireRole(['ADMIN', 'EDITOR']));

// Admin Job CRUD Routes
router.post('/', validate(createJobSchema), adminJobController.createJob);
router.get('/', adminJobController.getAllJobs);
router.get('/:id', adminJobController.getJobById);
router.patch('/:id', validate(updateJobSchema), adminJobController.updateJob);
router.delete('/:id', adminJobController.deleteJob);

export default router;
