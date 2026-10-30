import { Router } from 'express';
import { JobController } from '../controllers/job.controller';
import { BookmarkController } from '../controllers/bookmark.controller';
import { validate } from '../middleware/validate.middleware';
import { jobQuerySchema, idParamSchema } from '../validations/query.schema';
import { jobIdParamSchema } from '../validations/bookmark.schema';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { publicApiLimiter } from '../middleware/rate-limit.middleware';

const router = Router();

// Public Job Search & Catalog
router.get('/', publicApiLimiter, optionalAuthenticate, validate(jobQuerySchema), JobController.getPublicJobs);

// Related Jobs (must be placed before :id / :slug to avoid conflict)
router.get('/:id/related', validate(idParamSchema), JobController.getRelatedJobs);

// User Job Bookmarks
router.post('/:jobId/bookmark', authenticate, validate(jobIdParamSchema), BookmarkController.saveJob);
router.delete('/:jobId/bookmark', authenticate, validate(jobIdParamSchema), BookmarkController.removeJob);
router.post('/:jobId/bookmark/toggle', authenticate, validate(jobIdParamSchema), BookmarkController.toggleBookmark);
router.get('/:jobId/bookmark/status', authenticate, validate(jobIdParamSchema), BookmarkController.getBookmarkStatus);

// Get by ID or Slug
router.get('/:slug', optionalAuthenticate, JobController.getJobBySlug);

export default router;
