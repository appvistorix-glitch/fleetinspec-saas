import { Router } from 'express';
import * as userController from '../controllers/userController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', authorize('ADMIN', 'FLEET_MANAGER'), userController.listUsers);
router.post('/', authorize('ADMIN', 'FLEET_MANAGER'), userController.createUser);
router.get('/:id', userController.getUser);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), userController.updateUser);
router.delete('/:id', authorize('ADMIN'), userController.deleteUser);
router.post('/:id/reset-password', authorize('ADMIN'), userController.resetUserPassword);

export default router;
