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

import { authenticate, requireRole } from '../middleware/auth.middleware';
import { createOrganizationSchema, updateOrganizationSchema } from '../validations/organization.schema';

// Protected Organization Endpoints
router.post(
  '/',
  authenticate,
  requireRole(['ADMIN', 'EDITOR']),
  validate(createOrganizationSchema),
  OrganizationController.createOrganization
);

router.patch(
  '/:id',
  authenticate,
  requireRole(['ADMIN', 'EDITOR']),
  validate(updateOrganizationSchema),
  OrganizationController.updateOrganization
);

router.delete(
  '/:id',
  authenticate,
  requireRole(['ADMIN']), // Only admin can delete organizations
  OrganizationController.deleteOrganization
);

export default router;
