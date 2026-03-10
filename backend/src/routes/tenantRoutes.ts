import { Router } from 'express';
import * as tenantController from '../controllers/tenantController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', authorize('SUPER_ADMIN'), tenantController.listTenants);
router.post('/', authorize('SUPER_ADMIN'), tenantController.createTenant);
router.get('/stats', authorize('ADMIN', 'FLEET_MANAGER'), tenantController.getTenantStats);
router.get('/:id', tenantController.getTenant);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN'), tenantController.updateTenant);
router.delete('/:id', authorize('SUPER_ADMIN'), tenantController.deleteTenant);
router.get('/:id/stats', tenantController.getTenantStats);

export default router;
