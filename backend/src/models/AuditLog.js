import mongoose from 'mongoose';

/**
 * AuditLog — records important administrative and clinical actions.
 */
const auditLogSchema = new mongoose.Schema(
  {
    // User who performed the action (null for system actions)
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      default: 'System',
    },
    actorRole: {
      type: String,
      default: 'system',
    },
    // Action performed
    action: {
      type: String,
      required: true,
      trim: true,
    },
    // Category of action
    category: {
      type: String,
      enum: ['AUTH', 'PATIENT', 'SCAN', 'EXAMINATION', 'REPORT', 'USER', 'SYSTEM', 'ADMIN'],
      default: 'SYSTEM',
    },
    // Target resource
    targetModel: {
      type: String,
      default: '',
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Optional details / payload (non-sensitive)
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Request metadata
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
    // Outcome
    success: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ category: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;

