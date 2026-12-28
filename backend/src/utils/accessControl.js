import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import ExaminationRequest from '../models/ExaminationRequest.js';

/**
 * Returns the doctor's authorized Patient._id list (assigned patients +
 * patients with ACCEPTED or COMPLETED examination requests with this doctor).
 */
export async function getAuthorizedPatientIdsForDoctor(doctorId) {
  const [assigned, consulted] = await Promise.all([
    Patient.find({ assignedDoctor: doctorId }).distinct('_id'),
    ExaminationRequest.find({
      doctor: doctorId,
      patientProfile: { $ne: null },
      status: { $in: ['ACCEPTED', 'COMPLETED'] },
    }).distinct('patientProfile'),
  ]);

  const idMap = new Map();
  for (const id of [...assigned, ...consulted]) {
    if (id) idMap.set(id.toString(), id);
  }
  return Array.from(idMap.values());
}

/**
 * Checks whether an authenticated user can access a specific Patient record.
 * - admin: allowed (read-only clinical oversight)
 * - doctor: allowed if assignedDoctor === user._id OR has ACCEPTED/COMPLETED ExaminationRequest
 * - patient: allowed ONLY if user.patientProfileId matches patient._id
 */
export async function canUserAccessPatient(user, patientIdOrDoc) {
  if (!user || !patientIdOrDoc) return false;

  const patient =
    typeof patientIdOrDoc === 'object' && patientIdOrDoc._id
      ? patientIdOrDoc
      : await Patient.findById(patientIdOrDoc).select('_id assignedDoctor userId').lean();

  if (!patient) return false;
  const targetPatientId = patient._id.toString();

  if (user.role === 'admin') return true;

  if (user.role === 'patient') {
    const profileId = user.patientProfileId?._id?.toString() || user.patientProfileId?.toString();
    return Boolean(profileId && profileId === targetPatientId);
  }

  if (user.role === 'doctor') {
    const docId = user._id.toString();
    const assigned = patient.assignedDoctor?._id?.toString() || patient.assignedDoctor?.toString();
    if (assigned === docId) return true;

    const activeConsult = await ExaminationRequest.exists({
      doctor: user._id,
      patientProfile: patient._id,
      status: { $in: ['ACCEPTED', 'COMPLETED'] },
    });
    return Boolean(activeConsult);
  }

  return false;
}

/**
 * Checks whether an authenticated user can access a specific Scan record.
 * - admin: allowed
 * - patient: allowed ONLY if scan.patientId matches user.patientProfileId
 * - doctor: allowed if doctor uploaded it, OR scan.sharedWithDoctor === user._id,
 *           OR scan is linked to an ACCEPTED/COMPLETED consultation with this doctor,
 *           OR scan is non-private and doctor is assignedDoctor on patient.
 */
export async function canUserAccessScan(user, scan) {
  if (!user || !scan) return false;
  const scanPatientId = scan.patientId?._id?.toString() || scan.patientId?.toString();

  if (user.role === 'admin') return true;

  if (user.role === 'patient') {
    const profileId = user.patientProfileId?._id?.toString() || user.patientProfileId?.toString();
    return Boolean(profileId && scanPatientId && profileId === scanPatientId);
  }

  if (user.role === 'doctor') {
    const docId = user._id.toString();
    const uploaderId = scan.uploadedBy?._id?.toString() || scan.uploadedBy?.toString();
    if (uploaderId === docId) return true;

    const sharedDocId = scan.sharedWithDoctor?._id?.toString() || scan.sharedWithDoctor?.toString();
    if (sharedDocId === docId) return true;

    if (scan.examinationRequestId) {
      const reqMatch = await ExaminationRequest.exists({
        _id: scan.examinationRequestId,
        doctor: user._id,
        status: { $in: ['ACCEPTED', 'COMPLETED'] },
      });
      if (reqMatch) return true;
    }

    if (scan.visibility !== 'private' && scanPatientId) {
      return canUserAccessPatient(user, scanPatientId);
    }

    return false;
  }

  return false;
}

export function isValidObjectId(id) {
  return Boolean(id && mongoose.Types.ObjectId.isValid(id));
}
