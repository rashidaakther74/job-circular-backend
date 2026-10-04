import { Router } from 'express';
import authRoutes from './auth.routes';
import jobRoutes from './job.routes';
import categoryRoutes from './category.routes';
import organizationRoutes from './organization.routes';
import educationRoutes from './education.routes';
import locationRoutes from './location.routes';
import applicationRoutes from './application.routes';
import userRoutes from './user.routes';
import adminRoutes from './admin.routes';
import adminJobRoutes from './admin-job.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/jobs', jobRoutes);
router.use('/categories', categoryRoutes);
router.use('/organizations', organizationRoutes);
router.use('/education-levels', educationRoutes);
router.use('/locations', locationRoutes);
router.use('/applications', applicationRoutes);
router.use('/users', userRoutes);
router.use('/admin/jobs', adminJobRoutes);
router.use('/admin', adminRoutes);

export default router;
