import { Router } from 'express';
import { BookmarkController } from '../controllers/bookmark.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { paginationQuerySchema } from '../validations/query.schema';

const router = Router();

router.use(authenticate);

router.get('/me/saved-jobs', validate(paginationQuerySchema), BookmarkController.getUserSavedJobs);

export default router;
