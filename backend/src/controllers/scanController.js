/**
 * Scan Controller — Stage 4
 * =========================
 * Handles X-ray upload to MongoDB GridFS, scan listing,
 * image streaming, and scan deletion.
 *
 * GridFS bucket: "xrays"
 */

import Scan from '../models/Scan.js';
import Patient from '../models/Patient.js';
import { getGridFSBucket } from '../config/db.js';

// ─── CREATE: Upload scan image → GridFS → Scan record ─────────────────────────

/**
 * POST /api/v1/scans
 * Accepts multipart/form-data with "image" file field.
 * Streams the image directly to GridFS, then creates a Scan record.
 */
export async function uploadScan(req, res, next) {
  try {
    const { patientId, clinicalNotes } = req.body;

    if (!req.file) {
      return res.status(400).json({
        error: { code: 'NO_FILE', message: 'No image file provided.' },
      });
    }

    if (!patientId) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'patientId is required.' },
      });
    }

    // Validate patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        error: { code: 'PATIENT_NOT_FOUND', message: 'Patient not found.' },
      });
    }

    const bucket = getGridFSBucket();
    if (!bucket) {
      return res.status(503).json({
        error: { code: 'GRIDFS_UNAVAILABLE', message: 'GridFS storage is not ready.' },
      });
    }

    // Stream buffer to GridFS
    const uploadStream = bucket.openUploadStream(req.file.originalname, {
      metadata: {
        patientId: patient._id.toString(),
        uploadedBy: req.user.id,
        mimeType: req.file.mimetype,
      },
    });

    await new Promise((resolve, reject) => {
      uploadStream.end(req.file.buffer, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    const fileId = uploadStream.id;

    // Create Scan record in MongoDB
    const scan = await Scan.create({
      patientId: patient._id,
      fileId,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      clinicalNotes: clinicalNotes?.trim() || '',
      uploadedBy: req.user.id,
      status: 'uploaded',
    });

    // Increment patient scanCount
    await Patient.findByIdAndUpdate(patient._id, { $inc: { scanCount: 1 } });

    return res.status(201).json({
      message: 'Scan uploaded successfully.',
      scan: scan.toJSON(),
    });
  } catch (err) {
    next(err);
  }
}

// ─── LIST: Get scans (with optional patient filter) ───────────────────────────

/**
 * GET /api/v1/scans
 * Query params: patientId, status, page, limit
 */
export async function listScans(req, res, next) {
  try {
    const { patientId, status, page = 1, limit = 10 } = req.query;

    const filter = {};
    if (patientId) filter.patientId = patientId;
    if (status) filter.status = status;

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [docs, total] = await Promise.all([
      Scan.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .populate('patientId', 'name patientId')
        .populate('uploadedBy', 'name role'),
      Scan.countDocuments(filter),
    ]);

    const scans = docs.map((d) => d.toJSON());

    return res.json({
      scans,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET: Scan metadata by ID ─────────────────────────────────────────────────

/**
 * GET /api/v1/scans/:id
 */
export async function getScan(req, res, next) {
  try {
    const doc = await Scan.findById(req.params.id)
      .populate('patientId', 'name patientId age gender')
      .populate('uploadedBy', 'name role');

    if (!doc) {
      return res.status(404).json({
        error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' },
      });
    }

    return res.json({ scan: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

// ─── STREAM: Serve image from GridFS ─────────────────────────────────────────

/**
 * GET /api/v1/scans/:id/image
 * Streams the scan image bytes from GridFS to the browser.
 */
export async function streamScanImage(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id).lean();
    if (!scan) {
      return res.status(404).json({
        error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' },
      });
    }

    const bucket = getGridFSBucket();
    if (!bucket) {
      return res.status(503).json({
        error: { code: 'GRIDFS_UNAVAILABLE', message: 'GridFS not available.' },
      });
    }

    res.set({
      'Content-Type': scan.mimeType || 'image/jpeg',
      'Cache-Control': 'public, max-age=3600',
    });

    const downloadStream = bucket.openDownloadStream(scan.fileId);

    downloadStream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).json({ error: { code: 'FILE_NOT_FOUND', message: 'Image file not found in storage.' } });
      }
    });

    downloadStream.pipe(res);
  } catch (err) {
    next(err);
  }
}

// ─── STREAM: Serve heatmap from GridFS ───────────────────────────────────────

/**
 * GET /api/v1/scans/:id/heatmap
 * Streams the Grad-CAM heatmap image (populated by Stage 5 ML service).
 */
export async function streamScanHeatmap(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id).lean();
    if (!scan) {
      return res.status(404).json({ error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' } });
    }

    if (!scan.heatmapFileId) {
      return res.status(404).json({
        error: { code: 'NO_HEATMAP', message: 'No heatmap available. Run ML analysis first.' },
      });
    }

    const bucket = getGridFSBucket();
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
    const downloadStream = bucket.openDownloadStream(scan.heatmapFileId);
    downloadStream.on('error', () => {
      if (!res.headersSent) res.status(404).json({ error: { message: 'Heatmap file not found.' } });
    });
    downloadStream.pipe(res);
  } catch (err) {
    next(err);
  }
}

// ─── DELETE: Remove scan record and GridFS file ───────────────────────────────

/**
 * DELETE /api/v1/scans/:id
 * Removes the Scan record and deletes the underlying file from GridFS.
 */
export async function deleteScan(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) {
      return res.status(404).json({
        error: { code: 'SCAN_NOT_FOUND', message: 'Scan not found.' },
      });
    }

    const bucket = getGridFSBucket();

    // Delete original file from GridFS
    if (bucket && scan.fileId) {
      try {
        await bucket.delete(scan.fileId);
      } catch {
        // File may not exist — continue with record deletion
      }
    }

    // Delete heatmap file if present
    if (bucket && scan.heatmapFileId) {
      try {
        await bucket.delete(scan.heatmapFileId);
      } catch {
        // Ignore
      }
    }

    await Scan.findByIdAndDelete(scan._id);

    // Decrement patient scanCount
    await Patient.findByIdAndUpdate(scan.patientId, {
      $inc: { scanCount: -1 },
    });

    return res.json({ message: 'Scan deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
