import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController';
import { authenticate, tenancyMiddleware } from '../middlewares/auth';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', dashboardController.getDashboardData);
router.get('/chart/inspections', dashboardController.getInspectionsChart);

export default router;
