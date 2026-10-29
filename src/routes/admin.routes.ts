import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { CategoryController } from '../controllers/category.controller';
import { OrganizationController } from '../controllers/organization.controller';
import { EducationController } from '../controllers/education.controller';
import { LocationController } from '../controllers/location.controller';
import { AnalyticsController } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validate } from '../middleware/validate.middleware';
import { adminLimiter } from '../middleware/rate-limit.middleware';

import { createJobSchema, updateJobSchema } from '../validations/job.schema';
import { createCategorySchema, updateCategorySchema } from '../validations/category.schema';
import { createOrganizationSchema, updateOrganizationSchema } from '../validations/organization.schema';
import { createEducationSchema, updateEducationSchema } from '../validations/education.schema';
import { createLocationSchema, updateLocationSchema } from '../validations/location.schema';
import { createAttachmentSchema, deleteAttachmentSchema } from '../validations/attachment.schema';
import { updateUserRoleSchema, updateUserStatusSchema } from '../validations/user.schema';
import { idParamSchema, jobQuerySchema, adminUserQuerySchema } from '../validations/query.schema';

const router = Router();

// Base protection: All admin endpoints require authentication and admin limiter
router.use(adminLimiter);
router.use(authenticate);

// === ANALYTICS ===
router.get(
  '/analytics/overview',
  requireRole('ADMIN', 'EDITOR'),
  AnalyticsController.getOverview
);

// === JOBS MANAGEMENT (ADMIN & EDITOR) ===
router.get(
  '/jobs',
  requireRole('ADMIN', 'EDITOR'),
  validate(jobQuerySchema),
  AdminController.getAdminJobs
);
router.post(
  '/jobs',
  requireRole('ADMIN', 'EDITOR'),
  validate(createJobSchema),
  AdminController.createJob
);
router.get(
  '/jobs/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(idParamSchema),
  AdminController.getJobById
);
router.patch(
  '/jobs/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(updateJobSchema),
  AdminController.updateJob
);
router.delete(
  '/jobs/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  AdminController.deleteJob
);

// Job lifecycle state transitions
router.post(
  '/jobs/:id/publish',
  requireRole('ADMIN', 'EDITOR'),
  validate(idParamSchema),
  AdminController.publishJob
);
router.post(
  '/jobs/:id/unpublish',
  requireRole('ADMIN', 'EDITOR'),
  validate(idParamSchema),
  AdminController.unpublishJob
);
router.post(
  '/jobs/:id/close',
  requireRole('ADMIN', 'EDITOR'),
  validate(idParamSchema),
  AdminController.closeJob
);

// Attachments
router.post(
  '/jobs/:jobId/attachments',
  requireRole('ADMIN', 'EDITOR'),
  validate(createAttachmentSchema),
  AdminController.addAttachment
);
router.delete(
  '/jobs/:jobId/attachments/:attachmentId',
  requireRole('ADMIN', 'EDITOR'),
  validate(deleteAttachmentSchema),
  AdminController.deleteAttachment
);

// === CATEGORIES (ADMIN & EDITOR; DELETE: ADMIN) ===
router.post(
  '/categories',
  requireRole('ADMIN', 'EDITOR'),
  validate(createCategorySchema),
  CategoryController.createCategory
);
router.patch(
  '/categories/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(updateCategorySchema),
  CategoryController.updateCategory
);
router.delete(
  '/categories/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  CategoryController.deleteCategory
);

// === ORGANIZATIONS (ADMIN & EDITOR; DELETE: ADMIN) ===
router.post(
  '/organizations',
  requireRole('ADMIN', 'EDITOR'),
  validate(createOrganizationSchema),
  OrganizationController.createOrganization
);
router.patch(
  '/organizations/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(updateOrganizationSchema),
  OrganizationController.updateOrganization
);
router.delete(
  '/organizations/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  OrganizationController.deleteOrganization
);

// === EDUCATION LEVELS (ADMIN & EDITOR; DELETE: ADMIN) ===
router.post(
  '/education-levels',
  requireRole('ADMIN', 'EDITOR'),
  validate(createEducationSchema),
  EducationController.createEducationLevel
);
router.patch(
  '/education-levels/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(updateEducationSchema),
  EducationController.updateEducationLevel
);
router.delete(
  '/education-levels/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  EducationController.deleteEducationLevel
);

// === LOCATIONS (ADMIN & EDITOR; DELETE: ADMIN) ===
router.post(
  '/locations',
  requireRole('ADMIN', 'EDITOR'),
  validate(createLocationSchema),
  LocationController.createLocation
);
router.patch(
  '/locations/:id',
  requireRole('ADMIN', 'EDITOR'),
  validate(updateLocationSchema),
  LocationController.updateLocation
);
router.delete(
  '/locations/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  LocationController.deleteLocation
);

// === USER MANAGEMENT (ADMIN ONLY) ===
router.get(
  '/users',
  requireRole('ADMIN'),
  validate(adminUserQuerySchema),
  AdminController.getAllUsers
);
router.get(
  '/users/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  AdminController.getUserById
);
router.patch(
  '/users/:id/role',
  requireRole('ADMIN'),
  validate(updateUserRoleSchema),
  AdminController.updateUserRole
);
router.patch(
  '/users/:id/status',
  requireRole('ADMIN'),
  validate(updateUserStatusSchema),
  AdminController.updateUserStatus
);
router.delete(
  '/users/:id',
  requireRole('ADMIN'),
  validate(idParamSchema),
  AdminController.deleteUser
);

export default router;