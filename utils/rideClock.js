import * as SecureStore from 'expo-secure-store';

const KEY_PREFIX = 'evegah_ride_start_';
const MAX_RIDE_AGE_MS = 60 * 24 * 3600 * 1000;

const START_FIELDS = [
  'rideStartAt',
  'ride_start_time',
  'ride_started_at',
  'ride_start_datetime',
  'started_at',
  'start_datetime',
  'actual_start_time',
  'actual_pickup_time',
  'handover_time',
];

function storageKey(bookingId) {
  // SecureStore keys may only contain alphanumerics, ".", "-" and "_".
  return `${KEY_PREFIX}${String(bookingId).replace(/[^A-Za-z0-9._-]/g, '_')}`;
}

function toValidMs(value) {
  if (value == null || value === '') return null;
  const ms = typeof value === 'number' ? value : new Date(value).getTime();
  if (!Number.isFinite(ms)) return null;
  const now = Date.now();
  if (ms > now + 5 * 60 * 1000 || ms < now - MAX_RIDE_AGE_MS) return null;
  return ms;
}

export function parseRideStart(source) {
  if (!source || typeof source !== 'object') return null;
  for (const field of START_FIELDS) {
    const ms = toValidMs(source[field]);
    if (ms) return ms;
  }
  return null;
}

export async function resolveRideStartMs(bookingId, backendStartMs, scheduledStartMs) {
  const fromBackend = toValidMs(backendStartMs);
  const scheduled = toValidMs(scheduledStartMs);
  const scheduledPassed = scheduled && scheduled <= Date.now() ? scheduled : null;
  if (!bookingId) return fromBackend || scheduledPassed || Date.now();

  const key = storageKey(bookingId);
  let stored = null;
  try {
    stored = toValidMs(Number(await SecureStore.getItemAsync(key)));
  } catch (_) {}

  const start = fromBackend || stored || scheduledPassed || Date.now();
  if (start !== stored) {
    try {
      await SecureStore.setItemAsync(key, String(start));
    } catch (_) {}
  }
  return start;
}

export async function clearRideStart(bookingId) {
  if (!bookingId) return;
  try {
    await SecureStore.deleteItemAsync(storageKey(bookingId));
  } catch (_) {}
}
