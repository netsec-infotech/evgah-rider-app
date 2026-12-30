const test = require('node:test');
const assert = require('node:assert/strict');

const load = (name) => import(`../utils/${name}.js`);

test('release builds always use production unless EXPO_PUBLIC_API_URL is set', async () => {
  const { pickStaticBase, REMOTE_BASE, isMissingEndpoint } = await load('apiBase');
  assert.equal(pickStaticBase({ isDev: false }), REMOTE_BASE);
  assert.equal(pickStaticBase({ isDev: true }), null);
  assert.equal(pickStaticBase({ envUrl: 'https://x.test/api/', isDev: false }), 'https://x.test/api');
  assert.equal(isMissingEndpoint({ status: 404, data: {} }), true);
  assert.equal(isMissingEndpoint({ status: 404, data: { status: 'error', message: 'Receipt not found' } }), false);
});

test('slider config respects aliases, title and inactive slides', async () => {
  const { parseSliderConfig, normalizeSlide, isLightColor } = await load('sliders');
  const cfg = parseSliderConfig({
    data: {
      home_sliders: [{ id: 'a', active: false }],
      rent_sliders: [{ id: 'b', title: 'New', lines: ['Old'], sub: 'Legacy sub', tag: 'Hot', badgeColor: '#111111', fontStyle: 'bold' }],
      direction: 'rtl',
      auto_play_ms: 3000,
    },
  });
  assert.equal(cfg.home.length, 0);
  assert.equal(cfg.direction, 'rtl');
  assert.equal(cfg.autoPlayMs, 3000);
  const s = cfg.rent[0];
  assert.equal(s.title, 'New');
  assert.equal(s.subtitle, 'Legacy sub');
  assert.equal(s.badge, 'Hot');
  assert.equal(s.badgeTextColor, '#111111');
  assert.equal(s.fontKey, 'bold');
  const t = normalizeSlide({ lines: ['Only', 'lines'], subtitle: 'S', badgeText: 'B', badgeTextColor: '#222222', fontFamily: 'mono' });
  assert.equal(t.title, 'Only\nlines');
  assert.equal(t.subtitle, 'S');
  assert.equal(t.badge, 'B');
  assert.equal(t.badgeTextColor, '#222222');
  assert.equal(t.fontKey, 'mono');
  assert.equal(isLightColor('#ffffff'), true);
  assert.equal(isLightColor('#1E1B4B'), false);
  assert.equal(parseSliderConfig({ data: {} }), null);
});

test('zones match labels and codes', async () => {
  const { normalizeZone, findZone, filterZoneVehicles, buildFleet } = await load('zones');
  const gotri = normalizeZone({ id: 1, code: 'GTR', name: 'Gotri Zone', city: 'Vadodara', available_vehicles: 2, pricing: { packages: [{ model: 'Evegah City', name: 'Daily', price: 200, duration: 1 }] } });
  const other = normalizeZone({ id: 2, code: 'MNP', name: 'Manjalpur' });
  const zones = [gotri, other];
  assert.equal(findZone(zones, 'Gotri'), gotri);
  assert.equal(findZone(zones, 'Gotri Zone, Vadodara'), gotri);
  assert.equal(findZone(zones, 'gtr'), gotri);
  const kept = filterZoneVehicles([{ zone: 'Gotri' }, { zone: 'GTR' }, { zone: 'Manjalpur' }], gotri, zones);
  assert.equal(kept.length, 2);
  const fleet = buildFleet([{ evegah_model_name: 'Evegah City' }, { evegah_model_name: 'Evegah City' }], [], gotri);
  assert.equal(fleet.length, 1);
  assert.equal(fleet[0].availableCount, 2);
  assert.equal(fleet[0].priceNum, 200);
  assert.deepEqual(buildFleet([], [], gotri), []);
});

test('receipt requests carry the source', async () => {
  const { receiptPath, rideReceiptRef, normalizeReceipt, isPdf } = await load('receipt');
  assert.equal(receiptPath('R 1', { source: 'reservation', json: true }), '/receipts/R%201?format=json&source=reservation');
  assert.equal(receiptPath('W1', { source: 'wallet', download: true }), '/receipts/W1/download?source=wallet');
  assert.equal(receiptPath('X', { source: 'bogus', json: true }), '/receipts/X?format=json');
  assert.deepEqual(rideReceiptRef({ reservation_id: 'RES-1' }), { id: 'RES-1', source: 'reservation' });
  assert.deepEqual(rideReceiptRef({ reservation_id: 'RIDE_9', id: 9 }), { id: '9', source: 'renter' });
  const r = normalizeReceipt({ receipt_number: 'N1', line_items: [{ label: 'Fare', amount: 10 }], total: 10 });
  assert.equal(r.number, 'N1');
  assert.equal(r.items[0].label, 'Fare');
  assert.equal(isPdf(new TextEncoder().encode('%PDF-1.7')), true);
});

test('metrics fall back to profile fields', async () => {
  const { normalizeMetrics } = await load('metrics');
  const legacy = normalizeMetrics(null, { rider_id: 'EVR-1', performance_summary: { total_rides: 3, distance_km: 12, co2_saved_kg: '1.1 kg' } });
  assert.equal(legacy.riderId, 'EVR-1');
  assert.equal(legacy.co2SavedKg, 1.1);
  assert.equal(legacy.periods.length, 0);
  const next = normalizeMetrics({ riderId: 'EVR-2', periods: { thisMonth: { co2SavedKg: 2, changePct: null, series: [{ label: 'W1', co2SavedKg: 2 }] } } }, {});
  assert.equal(next.riderId, 'EVR-2');
  assert.equal(next.periods[0].changePct, null);
  assert.equal(next.periods[0].series[0].value, 2);
});

test('kyc helpers', async () => {
  const { isCallbackUrl, isKycVerified, kycTone, isValidSelfie, isDigiLockerUnavailable } = await load('kyc');
  const cb = 'https://evegah.cloud/api/kyc/digilocker/callback';
  assert.equal(isCallbackUrl(`${cb}?code=1&state=2`, cb), true);
  assert.equal(isCallbackUrl('https://digilocker.gov.in/login', cb), false);
  assert.equal(isKycVerified('Verified'), true);
  assert.equal(isKycVerified('Unverified'), false);
  assert.equal(kycTone('Under Review'), 'warning');
  assert.equal(isValidSelfie('data:image/jpeg;base64,AAAA'), true);
  assert.equal(isValidSelfie('data:image/heic;base64,AAAA'), false);
  assert.equal(isDigiLockerUnavailable({ status: 503 }), true);
});

test('fleet loads publicly and falls back only on older backends', async () => {
  const { loadFleetSource } = await load('zones');
  const fail = (status) => async () => { const e = new Error('x'); e.status = status; throw e; };
  const legacy = async () => ({ vehicles: ['legacy'], models: [] });
  let seen;
  const pub = await loadFleetSource({ name: 'Gotri Zone' }, {
    get: async (p) => { seen = p; return { zone: 'Gotri Zone', vehicles: [{ id: 1 }], models: [{ id: 2 }] }; },
    getToken: async () => null,
    loadLegacy: legacy,
  });
  assert.equal(seen, '/v1/fleet?zone=Gotri%20Zone');
  assert.equal(pub.models.length, 1);
  for (const status of [404, 401]) {
    const res = await loadFleetSource('Gotri', { get: fail(status), getToken: async () => 't', loadLegacy: legacy });
    assert.deepEqual(res.vehicles, ['legacy']);
    await assert.rejects(loadFleetSource('Gotri', { get: fail(status), getToken: async () => null, loadLegacy: legacy }), { status: 401 });
  }
  await assert.rejects(loadFleetSource('Gotri', { get: fail(500), getToken: async () => 't', loadLegacy: legacy }), { status: 500 });
});
