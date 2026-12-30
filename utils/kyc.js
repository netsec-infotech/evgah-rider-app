export function isKycVerified(status) {
  return ['verified', 'approved'].includes(String(status || '').trim().toLowerCase());
}

export function kycTone(status) {
  const s = String(status || '').toLowerCase();
  if (isKycVerified(s)) return 'success';
  if (s.includes('reject') || s.includes('fail')) return 'error';
  if (s.includes('review')) return 'warning';
  return 'info';
}

export function isCallbackUrl(url, callbackUrl) {
  if (!url || !callbackUrl) return false;
  const base = String(callbackUrl).split('?')[0].split('#')[0].replace(/\/+$/, '');
  const target = String(url).split('?')[0].split('#')[0].replace(/\/+$/, '');
  return Boolean(base) && target === base;
}

export function isDigiLockerUnavailable(err) {
  return err?.status === 503 || err?.status === 501 || err?.status === 405 || err?.status === 404;
}

export function photoUri(value) {
  if (!value || typeof value !== 'string') return null;
  const v = value.trim();
  if (!v) return null;
  if (v.startsWith('data:') || v.startsWith('http') || v.startsWith('/')) return v;
  if (/^[A-Za-z0-9+/=\s]{100,}$/.test(v)) return `data:image/${v.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,${v}`;
  return v;
}

export const MAX_SELFIE_BYTES = 5 * 1024 * 1024;

export function dataUriBytes(uri) {
  const b64 = String(uri || '').split(',')[1] || '';
  return Math.floor((b64.length * 3) / 4);
}

export function isValidSelfie(uri) {
  return /^data:image\/(jpeg|png);base64,/.test(String(uri || '')) && dataUriBytes(uri) > 0 && String(uri).length <= MAX_SELFIE_BYTES;
}

export function normalizeKycDetails(k = {}) {
  return {
    name: k.name || k.rider_name || '',
    dob: k.dateOfBirth || k.date_of_birth || '',
    gender: k.gender || '',
    address: typeof k.address === 'string' ? k.address : '',
    aadhaar: k.maskedAadhaar || k.masked_aadhaar || k.aadhaar_number || '',
    drivingLicense: k.drivingLicenceNumber || k.dl_number || '',
    photo: photoUri(k.aadhaarPhoto || k.aadhaar_photo || k.photo || k.photo_link),
    documents: Array.isArray(k.documents) ? k.documents : [],
  };
}
