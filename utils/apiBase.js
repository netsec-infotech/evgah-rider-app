// Pure helpers for choosing the single backend base used for a session.
export const REMOTE_BASE = 'https://evegah.cloud/api';

export function normalizeBase(value) {
  const s = String(value || '').trim().replace(/\/+$/, '');
  return s || null;
}

// Returns the fixed base, or null when development LAN probing should run.
export function pickStaticBase({ envUrl, isDev }) {
  const configured = normalizeBase(envUrl);
  if (configured) return configured;
  if (!isDev) return REMOTE_BASE;
  return null;
}

// A missing route on an older backend deployment.
export function isMissingEndpoint(err) {
  if (!err) return false;
  if (err.status === 405 || err.status === 501) return true;
  if (err.status !== 404) return false;
  const data = err.data;
  if (!data || typeof data !== 'object' || !data.status) return true;
  return /cannot (get|post|put)|route not found|endpoint not found|^not found$/i.test(String(data.message || ''));
}
