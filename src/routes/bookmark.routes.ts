import { Router } from 'express';
import { BookmarkController } from '../controllers/bookmark.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { savedJobsQuerySchema } from '../validations/bookmark.schema';

const router = Router();

router.use(authenticate);

router.get('/me/saved-jobs', validate(savedJobsQuerySchema), BookmarkController.getUserSavedJobs);

export default router;
