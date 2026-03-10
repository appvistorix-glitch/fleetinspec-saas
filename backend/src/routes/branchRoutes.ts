import { Router } from 'express';
import * as branchController from '../controllers/branchController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', branchController.listBranches);
router.post('/', authorize('ADMIN', 'FLEET_MANAGER'), branchController.createBranch);
router.get('/:id', branchController.getBranch);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), branchController.updateBranch);
router.delete('/:id', authorize('ADMIN'), branchController.deleteBranch);

export default router;
