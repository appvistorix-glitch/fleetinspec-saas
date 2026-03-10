import { Router } from 'express';
import * as damageController from '../controllers/damageController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', damageController.listDamages);
router.get('/:id', damageController.getDamage);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), damageController.updateDamage);
router.delete('/:id', authorize('ADMIN'), damageController.deleteDamage);

// Criar avaria a partir de uma vistoria
router.post('/inspection/:inspectionId', authorize('INSPECTOR', 'ADMIN', 'FLEET_MANAGER'), damageController.createDamage);

export default router;
