import mongoose from 'mongoose';

const appSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    facilityName: {
      type: String,
      trim: true,
      default: 'Lung Co-Pilot Clinical Center',
      maxlength: 120,
    },
    departmentName: {
      type: String,
      trim: true,
      default: 'Department of Thoracic Medicine & Diagnostic Imaging',
      maxlength: 160,
    },
    allowPatientSelfRegistration: {
      type: Boolean,
      default: true,
    },
    requirePhysicianApprovalForReports: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

const AppSettings = mongoose.model('AppSettings', appSettingsSchema);
export default AppSettings;
