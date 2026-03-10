import { Router } from 'express';
import * as checklistController from '../controllers/checklistController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', checklistController.listChecklists);
router.post('/', authorize('ADMIN', 'FLEET_MANAGER'), checklistController.createChecklist);
router.get('/:id', checklistController.getChecklist);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), checklistController.updateChecklist);
router.delete('/:id', authorize('ADMIN'), checklistController.deleteChecklist);

export default router;
