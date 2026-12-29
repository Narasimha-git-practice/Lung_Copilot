import mongoose from 'mongoose';

/**
 * Scan model — represents a chest X-ray uploaded for a patient.
 * Files are stored in MongoDB GridFS (bucket: "xrays").
 */
const ScanSchema = new mongoose.Schema(
  {
    // Link to the patient this scan belongs to
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },

    // GridFS file ID for the original X-ray image
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    // GridFS file ID for Grad-CAM heatmap (backward-compatible primary pointer)
    heatmapFileId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    // Disease-specific & model-versioned Grad-CAM heatmaps stored in GridFS
    heatmaps: [
      {
        _id: false,
        targetClass: {
          type: String,
          enum: ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule'],
          required: true,
        },
        fileId: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
        },
        modelVersion: {
          type: String,
          required: true,
          trim: true,
        },
        layer: {
          type: String,
          default: '',
          trim: true,
        },
        generatedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // Original filename as uploaded
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },

    // MIME type of the uploaded image
    mimeType: {
      type: String,
      enum: ['image/jpeg', 'image/png', 'image/webp', 'application/dicom'],
      required: true,
    },

    // File size in bytes
    fileSize: {
      type: Number,
      required: true,
    },

    // Scan status lifecycle
    status: {
      type: String,
      enum: ['uploaded', 'queued', 'processing', 'complete', 'failed'],
      default: 'uploaded',
      index: true,
    },

    // Image dimensions (populated after upload/processing)
    dimensions: {
      width: { type: Number, default: null },
      height: { type: Number, default: null },
    },

    // Clinical context notes provided at upload time
    clinicalNotes: {
      type: String,
      trim: true,
      default: '',
    },

    // Reference to the user who uploaded this scan
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Optional consultation link & visibility control
    examinationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExaminationRequest',
      default: null,
      index: true,
    },
    sharedWithDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    visibility: {
      type: String,
      enum: ['private', 'shared_with_doctor'],
      default: 'shared_with_doctor',
    },

    // ML classification status (kept strictly separate from upload status and doctor review status)
    inferenceStatus: {
      type: String,
      enum: ['not_run', 'processing', 'complete', 'failed', 'unavailable'],
      default: 'not_run',
      index: true,
    },
    inferenceError: {
      type: String,
      default: '',
    },
    lastInferenceAttemptAt: {
      type: Date,
      default: null,
    },

    // Grad-CAM heatmap generation status
    gradcamStatus: {
      type: String,
      enum: ['not_run', 'processing', 'complete', 'failed', 'unavailable'],
      default: 'not_run',
    },
    gradcamError: {
      type: String,
      default: '',
    },

    // Validated ML prediction results from external Python HTTP service
    prediction: {
      conditions: [
        {
          _id: false,
          name: {
            type: String,
            enum: ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule'],
            required: true,
          },
          confidence: {
            type: Number,
            min: 0,
            max: 1,
            required: true,
          },
          threshold: {
            type: Number,
            min: 0,
            max: 1,
            required: true,
          },
          predictedPositive: {
            type: Boolean,
            required: true,
          },
        },
      ],
      overallConfidence: { type: Number, default: null },
      modelVersion: { type: String, default: null },
      processedAt: { type: Date, default: null },
      provider: { type: String, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: upload storage state
ScanSchema.virtual('uploadStatus').get(function () {
  return this.fileId ? 'stored' : 'missing';
});

// Virtual: image URL (relative path frontend can use)
ScanSchema.virtual('imageUrl').get(function () {
  return `/api/v1/scans/${this._id}/image`;
});

// Virtual: heatmap URL (backward compatible + disease-aware fallback)
ScanSchema.virtual('heatmapUrl').get(function () {
  if (this.heatmapFileId) {
    return `/api/v1/scans/${this._id}/heatmap`;
  }
  if (Array.isArray(this.heatmaps) && this.heatmaps.length > 0) {
    const latest = this.heatmaps[this.heatmaps.length - 1];
    return `/api/v1/scans/${this._id}/heatmap?targetClass=${encodeURIComponent(latest.targetClass)}&modelVersion=${encodeURIComponent(latest.modelVersion)}`;
  }
  return null;
});

// Indexes for common query patterns
ScanSchema.index({ patientId: 1, createdAt: -1 });
ScanSchema.index({ status: 1, createdAt: -1 });
ScanSchema.index({ uploadedBy: 1 });

const Scan = mongoose.model('Scan', ScanSchema);
export default Scan;
