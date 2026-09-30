import { Router } from 'express';
import { LocationController } from '../controllers/location.controller';

const router = Router();

// Public Locations
router.get('/', LocationController.getAllLocations);

export default router;
