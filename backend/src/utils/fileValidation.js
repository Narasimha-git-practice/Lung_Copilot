/**
 * Server-side binary file signature (magic byte) validation for uploaded scans.
 * Prevents extension/MIME spoofing or corrupt non-image payloads.
 */
export function validateScanBuffer(buffer, mimeType) {
  if (!buffer || buffer.length < 4) {
    return { valid: false, reason: 'Uploaded file is empty or corrupted.' };
  }

  if (mimeType === 'image/png') {
    const isPng =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    return isPng ? { valid: true, normalizedMime: 'image/png' } : { valid: false, reason: 'File content does not match a valid PNG image.' };
  }

  if (mimeType === 'image/jpeg') {
    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    return isJpeg ? { valid: true, normalizedMime: 'image/jpeg' } : { valid: false, reason: 'File content does not match a valid JPEG image.' };
  }

  if (mimeType === 'image/webp') {
    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
    return isWebp ? { valid: true, normalizedMime: 'image/webp' } : { valid: false, reason: 'File content does not match a valid WebP image.' };
  }

  if (mimeType === 'application/dicom' || mimeType === 'application/octet-stream') {
    const isDicom = buffer.length >= 132 && buffer.toString('ascii', 128, 132) === 'DICM';
    return isDicom ? { valid: true, normalizedMime: 'application/dicom' } : { valid: false, reason: 'File content does not match a valid DICOM Part 10 object.' };
  }

  return { valid: false, reason: 'Unsupported image format. Allowed: JPEG, PNG, WebP, DICOM.' };
}
