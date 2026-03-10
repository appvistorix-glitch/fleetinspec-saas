import { Router } from 'express';
import * as vehicleController from '../controllers/vehicleController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', vehicleController.listVehicles);
router.post('/', authorize('ADMIN', 'FLEET_MANAGER'), vehicleController.createVehicle);
router.get('/:id', vehicleController.getVehicle);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), vehicleController.updateVehicle);
router.delete('/:id', authorize('ADMIN'), vehicleController.deleteVehicle);
router.get('/:id/history', vehicleController.getVehicleHistory);

export default router;
