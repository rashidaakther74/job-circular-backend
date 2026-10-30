import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { BookmarkController } from '../controllers/bookmark.controller';
import { ApplicationController } from '../controllers/application.controller';
import { PreferenceController } from '../controllers/preference.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { updateProfileSchema, updatePasswordSchema } from '../validations/user.schema';
import { paginationQuerySchema } from '../validations/query.schema';
import { savedJobsQuerySchema } from '../validations/bookmark.schema';
import {
  updatePreferencesSchema,
  addKeywordSchema,
  removeKeywordSchema,
  categoryIdParamSchema,
} from '../validations/preference.schema';

const router = Router();

router.use(authenticate);

// Profile
router.get('/me', UserController.getMe);
router.patch('/me', validate(updateProfileSchema), UserController.updateMe);
router.patch('/me/password', validate(updatePasswordSchema), UserController.updatePassword);

// User-specific relations
router.get('/me/saved-jobs', validate(savedJobsQuerySchema), BookmarkController.getUserSavedJobs);
router.get('/me/applications', validate(paginationQuerySchema), ApplicationController.getUserApplications);

// Personalization: Preferences (My Job Categories & My Keywords) & Personalized Job Feed
router.get('/me/preferences', PreferenceController.getUserPreferences);
router.put('/me/preferences', validate(updatePreferencesSchema), PreferenceController.updateUserPreferences);
router.post('/me/keywords', validate(addKeywordSchema), PreferenceController.addKeyword);
router.delete('/me/keywords', validate(removeKeywordSchema), PreferenceController.removeKeyword);
router.post('/me/categories/:categoryId', validate(categoryIdParamSchema), PreferenceController.addCategory);
router.delete('/me/categories/:categoryId', validate(categoryIdParamSchema), PreferenceController.removeCategory);
router.get('/me/personalized-jobs', validate(paginationQuerySchema), PreferenceController.getPersonalizedJobs);

export default router;
