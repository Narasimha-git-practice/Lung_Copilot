import mongoose from 'mongoose';

/**
 * ExaminationRequest — tracks requests from patients to doctors.
 * Workflow: PENDING → ACCEPTED | REJECTED → (if accepted) COMPLETED
 */
const examinationRequestSchema = new mongoose.Schema(
  {
    // The patient (User with role=patient) making the request
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // The doctor (User with role=doctor) receiving the request
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Linked Patient profile (the clinical Patient record)
    patientProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      default: null,
    },
    // Request status lifecycle
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED'],
      default: 'PENDING',
      index: true,
    },
    // Patient-provided description of symptoms / reason
    reason: {
      type: String,
      trim: true,
      required: [true, 'Please provide a reason for the examination request'],
      maxlength: [1000, 'Reason cannot exceed 1000 characters'],
    },
    // Any notes from the doctor (on accept/reject)
    doctorNotes: {
      type: String,
      trim: true,
      default: '',
    },
    // When doctor accepted/rejected
    respondedAt: {
      type: Date,
      default: null,
    },
    // When the examination was completed
    completedAt: {
      type: Date,
      default: null,
    },
    // Linked scan (populated when doctor uploads the X-ray)
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scan',
      default: null,
    },
    // Linked report (populated when doctor finalizes the report)
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      default: null,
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

examinationRequestSchema.index({ patient: 1, status: 1 });
examinationRequestSchema.index({ doctor: 1, status: 1 });
examinationRequestSchema.index({ createdAt: -1 });

const ExaminationRequest = mongoose.model('ExaminationRequest', examinationRequestSchema);

export default ExaminationRequest;

