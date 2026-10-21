import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { BookmarkController } from '../controllers/bookmark.controller';
import { ApplicationController } from '../controllers/application.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { updateProfileSchema, updatePasswordSchema } from '../validations/user.schema';
import { paginationQuerySchema } from '../validations/query.schema';

const router = Router();

router.use(authenticate);

// Profile
router.get('/me', UserController.getMe);
router.patch('/me', validate(updateProfileSchema), UserController.updateMe);
router.patch('/me/password', validate(updatePasswordSchema), UserController.updatePassword);

// User-specific relations
router.get('/me/saved-jobs', validate(paginationQuerySchema), BookmarkController.getUserSavedJobs);
router.get('/me/applications', validate(paginationQuerySchema), ApplicationController.getUserApplications);

export default router;
