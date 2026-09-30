import { Router } from 'express';
import { CategoryController } from '../controllers/category.controller';
import { validate } from '../middleware/validate.middleware';
import { slugParamSchema } from '../validations/query.schema';

const router = Router();

// Public Category Endpoints
router.get('/', CategoryController.getAllCategories);
router.get('/:slug', validate(slugParamSchema), CategoryController.getCategoryBySlug);

export default router;
