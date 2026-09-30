import { Router } from 'express';
import { JobController } from '../controllers/job.controller';
import { BookmarkController } from '../controllers/bookmark.controller';
import { validate } from '../middleware/validate.middleware';
import { jobQuerySchema, idParamSchema } from '../validations/query.schema';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { publicApiLimiter } from '../middleware/rate-limit.middleware';

const router = Router();

// Public Job Search & Catalog
router.get('/', publicApiLimiter, optionalAuthenticate, validate(jobQuerySchema), JobController.getPublicJobs);

// Related Jobs (must be placed before :id / :slug to avoid conflict)
router.get('/:id/related', validate(idParamSchema), JobController.getRelatedJobs);

// Get by ID or Slug
router.get('/:slug', optionalAuthenticate, JobController.getJobBySlug);

// User Job Bookmarks
router.post('/:jobId/bookmark', authenticate, BookmarkController.saveJob);
router.delete('/:jobId/bookmark', authenticate, BookmarkController.removeJob);

export default router;
