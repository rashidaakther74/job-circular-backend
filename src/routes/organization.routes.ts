import { Router } from 'express';
import { OrganizationController } from '../controllers/organization.controller';
import { validate } from '../middleware/validate.middleware';
import { paginationQuerySchema, slugParamSchema } from '../validations/query.schema';

const router = Router();

// Public Organization Endpoints
router.get('/', validate(paginationQuerySchema), OrganizationController.getAllOrganizations);
router.get('/:slug', validate(slugParamSchema), OrganizationController.getOrganizationBySlug);
router.get(
  '/:slug/jobs',
  validate(slugParamSchema),
  validate(paginationQuerySchema),
  OrganizationController.getOrganizationJobs
);

export default router;
