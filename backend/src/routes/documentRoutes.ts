import { Router } from 'express';
import * as documentController from '../controllers/documentController';
import { authenticate, authorize, tenancyMiddleware } from '../middlewares/auth';
import { uploadDocument, handleUploadError } from '../middlewares/upload';

const router = Router();

router.use(authenticate);
router.use(tenancyMiddleware);

router.get('/', documentController.listDocuments);
router.get('/expiring', documentController.getExpiringDocuments);
router.get('/:id', documentController.getDocument);
router.post(
  '/vehicle/:vehicleId',
  authorize('ADMIN', 'FLEET_MANAGER'),
  uploadDocument('document') as any,
  handleUploadError,
  documentController.createDocument
);
router.put('/:id', authorize('ADMIN', 'FLEET_MANAGER'), documentController.updateDocument);
router.delete('/:id', authorize('ADMIN'), documentController.deleteDocument);

export default router;