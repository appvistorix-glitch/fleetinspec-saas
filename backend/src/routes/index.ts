import { Router } from 'express';
import authRoutes from './authRoutes';
import tenantRoutes from './tenantRoutes';
import userRoutes from './userRoutes';
import branchRoutes from './branchRoutes';
import vehicleRoutes from './vehicleRoutes';
import checklistRoutes from './checklistRoutes';
import inspectionRoutes from './inspectionRoutes';
import damageRoutes from './damageRoutes';
import documentRoutes from './documentRoutes';
import dashboardRoutes from './dashboardRoutes';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

// Rotas de autenticação
router.use('/auth', authRoutes);

// Rotas protegidas
router.use('/tenants', tenantRoutes);
router.use('/users', userRoutes);
router.use('/branches', branchRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/checklists', checklistRoutes);
router.use('/inspections', inspectionRoutes);
router.use('/damages', damageRoutes);
router.use('/documents', documentRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
