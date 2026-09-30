import { Router } from 'express';
import { EducationController } from '../controllers/education.controller';

const router = Router();

// Public Education Levels
router.get('/', EducationController.getAllEducationLevels);

export default router;
