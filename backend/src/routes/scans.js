/**
 * Scan Routes — Stage 4
 * =====================
 * Mounts under /api/v1/scans
 * File uploads handled by multer (in-memory storage, streamed to GridFS).
 */

import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import {
  uploadScan,
  listScans,
  getScan,
  streamScanImage,
  streamScanHeatmap,
  deleteScan,
} from '../controllers/scanController.js';

const router = express.Router();

// Multer: in-memory storage, max 20 MB, images only
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/dicom'];
    const isDicomExt = file.originalname?.toLowerCase().endsWith('.dcm') && file.mimetype === 'application/octet-stream';
    if (allowed.includes(file.mimetype) || isDicomExt) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed: JPEG, PNG, WebP, DICOM.'));
    }
  },
});

// All scan routes require authentication
router.use(authenticate);

// ── Multer error handler wrapper ──────────────────────────────────────────────
// Catches multer validation errors (wrong MIME type, file too large) and
// converts them to structured 400 JSON responses before hitting the controller.
function withUpload(multerMiddleware, handler) {
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          error: {
            code: 'UPLOAD_ERROR',
            message: err.message || 'File upload rejected.',
          },
        });
      }
      handler(req, res, next);
    });
  };
}

// POST   /api/v1/scans                — upload X-ray
router.post('/', withUpload(upload.single('image'), uploadScan));

// GET    /api/v1/scans                — list scans (with optional filters)
router.get('/', listScans);

// GET    /api/v1/scans/:id            — get scan metadata
router.get('/:id', getScan);

// GET    /api/v1/scans/:id/image      — stream original image from GridFS
router.get('/:id/image', streamScanImage);

// GET    /api/v1/scans/:id/heatmap    — stream heatmap from GridFS (Stage 5)
router.get('/:id/heatmap', streamScanHeatmap);

// DELETE /api/v1/scans/:id            — remove scan and GridFS files
router.delete('/:id', deleteScan);

export default router;

