import { Router } from 'express';
import { ApplicationController } from '../controllers/application.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createApplicationSchema,
  updateApplicationSchema,
} from '../validations/application.schema';
import { idParamSchema, paginationQuerySchema } from '../validations/query.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate(paginationQuerySchema), ApplicationController.getUserApplications);
router.post('/', validate(createApplicationSchema), ApplicationController.createApplication);
router.get('/:id', validate(idParamSchema), ApplicationController.getApplicationById);
router.patch('/:id', validate(updateApplicationSchema), ApplicationController.updateApplication);
router.delete('/:id', validate(idParamSchema), ApplicationController.deleteApplication);

export default router;
