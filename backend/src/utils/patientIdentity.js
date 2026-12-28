import Patient from '../models/Patient.js';
import User from '../models/User.js';

/**
 * Generates a unique human-readable patientId (PAT-XXXXXX) safely.
 */
export async function generateUniquePatientCode(prefix = 'PAT') {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
    const exists = await Patient.exists({ patientId: candidate });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

/**
 * Creates a canonical Patient clinical profile linked to a patient User,
 * or returns the existing linked profile if already present (idempotent).
 */
export async function ensureLinkedPatientProfile(user, extra = {}) {
  if (!user || user.role !== 'patient') return null;

  if (user.patientProfileId) {
    const existing = await Patient.findById(user.patientProfileId);
    if (existing) {
      if (!existing.userId) {
        existing.userId = user._id;
        await existing.save();
      }
      return existing;
    }
  }

  // Check if a Patient document already explicitly references this userId
  const byUserId = await Patient.findOne({ userId: user._id });
  if (byUserId) {
    if (!user.patientProfileId || user.patientProfileId.toString() !== byUserId._id.toString()) {
      user.patientProfileId = byUserId._id;
      await user.save();
    }
    return byUserId;
  }

  const gender = ['Male', 'Female', 'Other'].includes(user.gender) ? user.gender : (extra.gender || 'Other');
  const computedAge =
    typeof extra.age === 'number'
      ? extra.age
      : user.dateOfBirth
        ? Math.max(0, Math.floor((Date.now() - new Date(user.dateOfBirth)) / (365.25 * 24 * 60 * 60 * 1000)))
        : 0;

  const patientId = extra.patientId || (await generateUniquePatientCode('PAT'));
  const profile = await Patient.create({
    patientId,
    name: user.name,
    age: computedAge,
    gender,
    contact: {
      email: user.email,
      phone: user.phone || extra.phone || '',
      address: user.address || extra.address || '',
    },
    status: extra.status || 'Outpatient',
    smokingStatus: extra.smokingStatus || 'Never',
    userId: user._id,
  });

  user.patientProfileId = profile._id;
  await user.save();
  return profile;
}

/**
 * Dry-run audit of patient User <-> Patient profile links.
 * Detects orphaned users, broken/mismatched references, and ambiguous email matches
 * without silently modifying or merging any records.
 */
export async function auditPatientIdentityLinks() {
  const patientUsers = await User.find({ role: 'patient' })
    .select('_id name email patientProfileId createdAt')
    .lean();

  const orphanedUsers = [];
  const brokenLinks = [];
  const ambiguousMatches = [];
  const validLinks = [];

  for (const u of patientUsers) {
    const emailMatches = await Patient.find({ 'contact.email': u.email })
      .select('_id patientId name userId createdAt')
      .lean();

    if (emailMatches.length > 1) {
      ambiguousMatches.push({
        userId: u._id,
        userEmail: u.email,
        userName: u.name,
        candidateProfiles: emailMatches,
      });
    }

    if (!u.patientProfileId) {
      orphanedUsers.push({
        userId: u._id,
        email: u.email,
        name: u.name,
        candidateProfiles: emailMatches,
      });
      continue;
    }

    const profile = await Patient.findById(u.patientProfileId)
      .select('_id patientId name userId')
      .lean();

    if (!profile) {
      brokenLinks.push({
        userId: u._id,
        email: u.email,
        missingPatientProfileId: u.patientProfileId,
        candidateProfiles: emailMatches,
      });
    } else if (profile.userId && profile.userId.toString() !== u._id.toString()) {
      brokenLinks.push({
        userId: u._id,
        email: u.email,
        patientProfileId: profile._id,
        conflictingUserId: profile.userId,
      });
    } else {
      validLinks.push({ userId: u._id, patientProfileId: profile._id });
    }
  }

  return {
    checkedUsers: patientUsers.length,
    validCount: validLinks.length,
    orphanedUsers,
    brokenLinks,
    ambiguousMatches,
  };
}
