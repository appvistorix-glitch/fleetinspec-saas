import { Router } from 'express';
import * as inspectionController from '../controllers/inspectionController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', inspectionController.listInspections);
router.post('/', authorize('INSPECTOR', 'ADMIN', 'FLEET_MANAGER'), inspectionController.createInspection);
router.get('/:id', inspectionController.getInspection);
router.post('/:id/responses', authorize('INSPECTOR', 'ADMIN', 'FLEET_MANAGER'), inspectionController.saveResponses);
router.post('/:id/complete', authorize('INSPECTOR', 'ADMIN', 'FLEET_MANAGER'), inspectionController.completeInspection);
router.get('/:id/compare', inspectionController.compareInspections);

export default router;
