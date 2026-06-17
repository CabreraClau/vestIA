import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import type { TryOnController } from '../controllers/TryOnController.js';
import { AppError } from '../shared/errors/AppError.js';
import { createRequestId } from '../shared/utils/createRequestId.js';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * multer con memoryStorage: la imagen vive solo en memoria (req.file.buffer).
 * NO se escribe en disco ni se persiste en ningún lado.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Formato no soportado. Subí una imagen JPG, PNG o WEBP.', 415));
    }
  },
});

export function createTryOnRouter(controller: TryOnController): Router {
  const router = Router();
  const uploadSingle = upload.single('userPhoto');

  router.post('/try-on', (req: Request, res: Response, next: NextFunction) => {
    uploadSingle(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }

      const requestId = createRequestId();

      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'La imagen es muy pesada (máx. 10 MB).'
            : 'No pudimos procesar la imagen enviada.';
        res.status(400).json({ requestId, status: 'error', message });
        return;
      }

      if (err instanceof AppError) {
        res.status(err.statusCode).json({ requestId, status: 'error', message: err.safeMessage });
        return;
      }

      res.status(400).json({
        requestId,
        status: 'error',
        message: 'No pudimos procesar la solicitud.',
      });
    });
  }, controller.handleTryOn);

  return router;
}
