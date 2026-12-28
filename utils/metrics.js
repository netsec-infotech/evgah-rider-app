const num = (v) => {
  if (v == null || v === '') return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

export const PERIODS = [
  { key: 'thisMonth', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'allTime', label: 'All time' },
];

export function normalizeMetrics(metrics, profile) {
  const m = metrics && typeof metrics === 'object' ? metrics : {};
  const p = profile && typeof profile === 'object' ? profile : {};
  const ps = p.performance_summary || {};
  const pick = (...vals) => {
    for (const v of vals) {
      const n = num(v);
      if (n != null) return n;
    }
    return null;
  };
  const rawPeriods = m.periods || ps.periods || null;
  const periods = rawPeriods && typeof rawPeriods === 'object'
    ? PERIODS.filter(({ key }) => rawPeriods[key]).map(({ key, label }) => {
      const per = rawPeriods[key];
      return {
        key,
        label,
        co2SavedKg: num(per.co2SavedKg) ?? 0,
        distanceKm: num(per.distanceKm) ?? 0,
        rides: num(per.rides) ?? 0,
        changePct: num(per.changePct),
        series: (Array.isArray(per.series) ? per.series : []).map((s) => ({ label: String(s?.label ?? ''), value: num(s?.co2SavedKg) ?? 0 })),
      };
    })
    : [];
  return {
    riderId: m.riderId || p.rider_id || p.riderId || p.renter?.rider_id || '',
    totalRides: pick(m.totalRides, ps.totalRides, ps.total_rides),
    distanceKm: pick(m.distanceKm, ps.distanceKm, ps.distance_km),
    co2SavedKg: pick(m.co2SavedKg, ps.co2SavedKg, ps.co2_saved_kg),
    activeRides: pick(m.activeRides, ps.activeRides),
    completedRides: pick(m.completedRides, ps.completedRides),
    treesEquivalent: pick(m.treesEquivalent, ps.treesEquivalent, ps.trees_equivalent),
    petrolSavedLitres: pick(m.petrolSavedLitres, ps.petrolSavedLitres, ps.petrol_saved_litres),
    periods,
  };
}

export function fmt(value, unit = '') {
  if (value == null) return '—';
  const n = Math.round(value * 10) / 10;
  return `${n.toLocaleString('en-IN')}${unit ? ` ${unit}` : ''}`;
}
