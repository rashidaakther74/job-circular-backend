import { Router } from 'express';
import { TaxonomyController } from '../controllers/taxonomy.controller';
import { validate } from '../middleware/validate.middleware';
import { createTaxonomySchema, updateTaxonomySchema } from '../validations/taxonomy.schema';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Public Taxonomy Endpoints
router.get('/', TaxonomyController.getAll);
router.get('/:idOrSlug', TaxonomyController.getByIdOrSlug);

// Protected Taxonomy Endpoints
router.post(
  '/',
  authenticate,
  requireRole(['ADMIN', 'EDITOR']),
  validate(createTaxonomySchema),
  TaxonomyController.create
);

router.patch(
  '/:id',
  authenticate,
  requireRole(['ADMIN', 'EDITOR']),
  validate(updateTaxonomySchema),
  TaxonomyController.update
);

router.delete(
  '/:id',
  authenticate,
  requireRole(['ADMIN']), // Only admin can delete taxonomies to avoid breaking jobs
  TaxonomyController.delete
);

export default router;
