import mongoose from 'mongoose';

/**
 * Notification model — in-app notifications for all roles.
 */
const notificationSchema = new mongoose.Schema(
  {
    // Recipient user
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'EXAMINATION_REQUEST',    // patient → doctor: new request
        'REQUEST_ACCEPTED',       // doctor → patient: request accepted
        'REQUEST_REJECTED',       // doctor → patient: request rejected
        'SCAN_UPLOADED',          // doctor uploads scan for patient
        'REPORT_AVAILABLE',       // doctor finalizes report → patient notified
        'SYSTEM',                 // system-generated notification
        'ADMIN',                  // admin → any user
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Optional link to related resource
    link: {
      type: String,
      default: '',
    },
    // Related entity (e.g., examination request ID, scan ID)
    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    relatedModel: {
      type: String,
      enum: ['ExaminationRequest', 'Scan', 'Report', 'User', ''],
      default: '',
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

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;

