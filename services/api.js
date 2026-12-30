import { NativeModules, Platform } from 'react-native';
import * as NativeSecureStore from 'expo-secure-store';
import { REMOTE_BASE, pickStaticBase, isMissingEndpoint } from '../utils/apiBase';

export { isMissingEndpoint };

// SecureStore has no web implementation; web is only used for previews.
const SecureStore = Platform.OS === 'web'
  ? {
      getItemAsync: async (k) => globalThis.localStorage?.getItem(k) ?? null,
      setItemAsync: async (k, v) => globalThis.localStorage?.setItem(k, v),
      deleteItemAsync: async (k) => globalThis.localStorage?.removeItem(k),
    }
  : NativeSecureStore;

const LAN_IP = '192.168.10.9';

const TOKEN_KEY = 'evegah_rider_auth_token';
const TOKEN_BASE_KEY = 'evegah_rider_auth_base';
const RIDER_KEY = 'evegah_rider_profile';
const ONBOARDING_KEY = 'evegah_has_seen_onboarding';
const WALLET_INTRO_KEY = 'evegah_wallet_intro_seen';

const GET_TIMEOUT_MS = 20000;
const POST_TIMEOUT_MS = 30000;

async function readFlag(key) {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) === 'true';
    return (await SecureStore.getItemAsync(key)) === 'true';
  } catch (err) {
    return false;
  }
}

async function writeFlag(key) {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(key, 'true');
      return;
    }
    await SecureStore.setItemAsync(key, 'true');
  } catch (err) {
    console.warn('Could not persist app state:', err?.message);
  }
}

export const hasSeenOnboarding = () => readFlag(ONBOARDING_KEY);
export const setHasSeenOnboarding = () => writeFlag(ONBOARDING_KEY);
export const hasSeenWalletIntro = () => readFlag(WALLET_INTRO_KEY);
export const setHasSeenWalletIntro = () => writeFlag(WALLET_INTRO_KEY);

// ---------------------------------------------------------------------------
// Single backend base for the whole session
// ---------------------------------------------------------------------------

const IS_DEV = typeof __DEV__ !== 'undefined' && __DEV__;
const STATIC_BASE = pickStaticBase({ envUrl: process.env.EXPO_PUBLIC_API_URL, isDev: IS_DEV });

let sessionBase = STATIC_BASE;
let basePromise = null;

function getLocalCandidates() {
  const candidates = [];
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL || '';
    const match = scriptURL.match(/https?:\/\/([^:/]+)/);
    if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1' && match[1] !== '10.0.2.2') {
      candidates.push(`http://${match[1]}:5000/api`);
    }
  } catch (_) {}
  candidates.push(`http://${LAN_IP}:5000/api`);
  candidates.push('http://192.168.10.13:5000/api');
  if (Platform.OS === 'android') candidates.push('http://10.0.2.2:5000/api');
  candidates.push('http://localhost:5000/api');
  return [...new Set(candidates)];
}

async function isHealthy(base) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${base}/health`, { signal: controller.signal });
    const body = await res.json().catch(() => null);
    return res.ok && body?.status === 'ok';
  } catch (_) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function probeDevBase() {
  const candidates = getLocalCandidates();
  const results = await Promise.all(candidates.map(isHealthy));
  const idx = results.indexOf(true);
  return idx >= 0 ? candidates[idx] : REMOTE_BASE;
}

export function resolveApiBase() {
  if (sessionBase) return Promise.resolve(sessionBase);
  if (!basePromise) {
    basePromise = probeDevBase().then((base) => {
      sessionBase = base;
      return base;
    });
  }
  return basePromise;
}

export function getApiBase() {
  return sessionBase || REMOTE_BASE;
}

export function getBaseForPath() {
  return getApiBase();
}

export const BASE = STATIC_BASE || REMOTE_BASE;

// ---------------------------------------------------------------------------
// Session storage
// ---------------------------------------------------------------------------

const sessionListeners = new Set();
export function onSessionExpired(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export async function getAuthToken() {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return null;
    const issuedBy = await SecureStore.getItemAsync(TOKEN_BASE_KEY);
    const base = await resolveApiBase();
    // Tokens from before this change were issued by production in release builds.
    const owner = issuedBy || REMOTE_BASE;
    if (owner !== base || token.startsWith('token_')) {
      await clearAuthSession();
      return null;
    }
    return token;
  } catch (err) {
    return null;
  }
}

export async function setAuthToken(token) {
  try {
    if (token) {
      const base = await resolveApiBase();
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      await SecureStore.setItemAsync(TOKEN_BASE_KEY, base);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(TOKEN_BASE_KEY);
    }
  } catch (err) {
    console.warn('Could not persist auth token:', err?.message);
  }
}

const SENSITIVE_RIDER_KEYS = ['aadhaar_photo', 'aadhaarPhoto', 'live_photo', 'selfie', 'photo', 'photo_link'];

function sanitizeRider(rider) {
  const clean = { ...rider };
  SENSITIVE_RIDER_KEYS.forEach((key) => delete clean[key]);
  ['avatar', 'avatar_url', 'photo_url'].forEach((key) => {
    if (typeof clean[key] === 'string' && clean[key].startsWith('data:')) delete clean[key];
  });
  return clean;
}

export async function getStoredRider() {
  try {
    const raw = await SecureStore.getItemAsync(RIDER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

export async function setStoredRider(rider) {
  try {
    if (rider) {
      await SecureStore.setItemAsync(RIDER_KEY, JSON.stringify(sanitizeRider(rider)));
    } else {
      await SecureStore.deleteItemAsync(RIDER_KEY);
    }
  } catch (err) {
    console.warn('Could not persist rider profile:', err?.message);
  }
}

export async function clearAuthSession() {
  API_CACHE.clear();
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(TOKEN_BASE_KEY);
    await SecureStore.deleteItemAsync(RIDER_KEY);
  } catch (_) {}
}

export function resolveMediaUrl(mediaPath) {
  if (!mediaPath) return null;
  let s = String(mediaPath).trim();
  if (!s || s.startsWith('blob:')) return null;
  if (s.startsWith('/data:')) s = s.slice(1);
  if (s.startsWith('data:')) return s;

  const activeBase = getApiBase();
  const host = activeBase.replace(/\/api\/?$/, '');
  const hostWithApi = activeBase.endsWith('/api') ? activeBase : `${activeBase}/api`;

  if (s.startsWith('http://') || s.startsWith('https://')) {
    if (s.includes('evegah.cloud/uploads/')) {
      return s.replace('evegah.cloud/uploads/', 'evegah.cloud/api/uploads/');
    }
    if (/^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.)/.test(s)) {
      const upload = s.match(/\/uploads\/[^\s?#]+/);
      if (upload) return `${hostWithApi}${upload[0]}`;
    }
    return s;
  }

  const clean = s.startsWith('/') ? s : `/${s}`;
  if (clean.startsWith('/api/uploads/')) return `${host}${clean}`;
  if (clean.startsWith('/uploads/')) return `${hostWithApi}${clean}`;
  if (/\.(jpe?g|png|webp|gif|svg)$/i.test(clean)) return `${hostWithApi}/uploads${clean}`;
  return `${host}${clean}`;
}

export function last10(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

const API_CACHE = new Map();
const IN_FLIGHT = new Map();
const CACHE_TTL = 60 * 1000;

export function clearApiCache() {
  API_CACHE.clear();
}

export async function authHeaders(accept = 'application/json') {
  const token = await getAuthToken();
  return { Accept: accept, ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

function networkError(err) {
  const timedOut = err?.name === 'AbortError';
  const e = new Error(
    timedOut
      ? 'The server took too long to respond. Please try again.'
      : 'Unable to reach Evegah. Check your internet connection and try again.'
  );
  e.isNetwork = true;
  return e;
}

async function request(method, path, body, options = {}) {
  const base = await resolveApiBase();
  const token = options.anonymous ? null : await getAuthToken();
  const headers = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const controller = new AbortController();
  const timeout = options.timeout || (method === 'GET' ? GET_TIMEOUT_MS : POST_TIMEOUT_MS);
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  let data;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : {};
    } catch (_) {
      data = {};
    }
  } catch (err) {
    throw networkError(err);
  } finally {
    clearTimeout(timer);
  }

  if (res.ok) return data;

  if (res.status === 401 && token && !options.keepSession) {
    const current = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
    if (current === token) {
      await clearAuthSession();
      sessionListeners.forEach((fn) => fn());
    }
  }

  const err = new Error(data?.message || data?.error || `Request failed (${res.status})`);
  err.status = res.status;
  err.data = data;
  throw err;
}

export async function apiGet(path, options = {}) {
  const { skipCache = false, forceRefresh = false, noStore = false } = options;
  const live = /^\/(payments|reservations\/active-ride|kyc|iot|rides)/.test(path);
  const fresh = skipCache || forceRefresh || noStore || live;

  if (!fresh && API_CACHE.has(path)) {
    const entry = API_CACHE.get(path);
    if (Date.now() - entry.time < CACHE_TTL) return entry.data;
  }
  if (IN_FLIGHT.has(path)) return IN_FLIGHT.get(path);

  const pending = request('GET', path, undefined, options)
    .then((data) => {
      if (!noStore) API_CACHE.set(path, { data, time: Date.now() });
      return data;
    })
    .finally(() => IN_FLIGHT.delete(path));
  IN_FLIGHT.set(path, pending);
  return pending;
}

export async function apiPost(path, body, options = {}) {
  const data = await request('POST', path, body ?? {}, options);
  API_CACHE.clear();
  return data;
}

export function unwrap(res) {
  if (res && res.status === 'error') {
    const err = new Error(res.message || 'Request failed');
    err.data = res;
    throw err;
  }
  return res?.data ?? res;
}

export async function prefetchInitialData() {
  await resolveApiBase();
  await apiGet('/v1/getzoneDetailWithBikeCountList').catch(() => {});
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function sendRiderOtp(mobile) {
  return apiPost('/renters/send-otp', { mobile: last10(mobile) }, { anonymous: true });
}

export async function verifyRiderOtp(mobile, otp) {
  const res = await apiPost('/renters/verify-otp', { mobile: last10(mobile), otp }, { anonymous: true });
  const token = res?.token || res?.data?.token;
  const renter = res?.renter || res?.data?.renter;
  if (!token) throw new Error(res?.message || 'Sign-in failed. Please try again.');
  API_CACHE.clear();
  await setAuthToken(token);
  if (renter) await setStoredRider(renter);
  return { ...res, token, renter };
}

export async function cancelReservation(reservationId, reason = 'Cancelled by rider from app') {
  if (!reservationId) throw new Error('Missing booking reference.');
  const rider = await getStoredRider();
  return apiPost(`/reservations/${encodeURIComponent(reservationId)}/cancel`, {
    reservation_id: reservationId,
    mobile: last10(rider?.mobile || rider?.phone) || undefined,
    status: 'Cancelled',
    cancelled_by: 'rider',
    reason,
  });
}

export async function fetchRiderProfile(mobile, options = {}) {
  return apiGet(`/renters/profile?mobile=${last10(mobile)}`, options);
}

export async function deleteRiderAccount(mobile) {
  const clean = last10(mobile);
  if (clean.length !== 10) throw new Error('Could not identify your account.');
  let res;
  try {
    res = await request('DELETE', '/renters', { mobiles: [clean] });
  } catch (err) {
    if (err?.status === 409 && !err.data?.message && !err.data?.error) {
      err.message = 'Finish your active ride before deleting your account.';
    }
    throw err;
  }
  unwrap(res);
  API_CACHE.clear();
  return res;
}

export async function fetchRiderMetrics(mobile) {
  return unwrap(await apiGet(`/renters/metrics/${last10(mobile)}`, { forceRefresh: true }));
}

// ---------------------------------------------------------------------------
// Referral
// ---------------------------------------------------------------------------

export async function fetchReferral(mobile, name) {
  const q = `mobile=${last10(mobile)}&name=${encodeURIComponent(name || '')}`;
  return unwrap(await apiGet(`/referral?${q}`, { forceRefresh: true }));
}

export async function applyReferralCode(mobile, referralCode) {
  return unwrap(
    await apiPost('/referral/apply', {
      mobile: last10(mobile),
      referralCode: String(referralCode || '').trim().toUpperCase(),
    })
  );
}

export async function redeemReferralPoints(mobile, pointsToRedeem, offerName) {
  return apiPost('/referral/redeem', { mobile: last10(mobile), pointsToRedeem, offerName });
}

// ---------------------------------------------------------------------------
// KYC
// ---------------------------------------------------------------------------

export async function requestAadhaarOtp(aadhaarNumber, mobile) {
  return apiPost('/kyc/aadhaar/otp', {
    aadhaar_number: String(aadhaarNumber).replace(/\D/g, ''),
    mobile: mobile || undefined,
    consent: 'y',
    reason: 'For KYC',
  });
}

export async function verifyAadhaarOtp(referenceId, otp, mobile) {
  return apiPost('/kyc/aadhaar/verify', {
    reference_id: referenceId,
    otp: String(otp).trim(),
    mobile: mobile || undefined,
  });
}

export async function getKycStatus(mobile) {
  return apiGet(`/kyc/status?mobile=${last10(mobile)}`, { noStore: true });
}

export async function initiateDigiLocker(mobile) {
  return unwrap(await apiPost('/kyc/digilocker/initiate', { mobile: last10(mobile) }));
}

export async function fetchDigiLockerStatus(sessionId) {
  return unwrap(
    await apiGet(`/kyc/digilocker/status/${encodeURIComponent(sessionId)}`, { noStore: true })
  );
}

export async function submitKycSelfie(mobile, sessionId, image) {
  return unwrap(
    await apiPost('/kyc/selfie', { mobile: last10(mobile), sessionId, image }, { timeout: 60000 })
  );
}

export function shortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || '');
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function rupee(amount, credit) {
  const value = Math.abs(Number(amount) || 0).toFixed(2);
  if (credit == null) return `₹${value}`;
  return `${credit ? '+' : '−'}₹${value}`;
}
