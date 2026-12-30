// Zone and vehicle matching helpers shared by Home, Location, Rent and Vehicle list.

export function zoneKey(value) {
  return String(value || '')
    .split(',')[0]
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(zone|hub)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function canonicalZoneName(zone) {
  if (!zone) return '';
  if (typeof zone === 'string') return zone.split(',')[0].trim();
  return String(zone.zoneName || zone.name || zone.shortName || '').split(',')[0].trim();
}

export function sameZone(a, b) {
  const ka = zoneKey(a);
  const kb = zoneKey(b);
  return Boolean(ka && kb && ka === kb);
}

export function findZone(zones, target) {
  if (!Array.isArray(zones) || !target) return null;
  if (typeof target === 'object') {
    const id = target.zoneId ?? target.id;
    const code = target.code;
    const byId = zones.find(
      (z) =>
        (id != null && (String(z.id) === String(id) || String(z.zoneId) === String(id) || String(z.code) === String(id))) ||
        (code && String(z.code) === String(code))
    );
    if (byId) return byId;
  }
  const name = canonicalZoneName(target);
  const code = name.toLowerCase();
  return zones.find((z) => sameZone(z.name, name)) || zones.find((z) => z.code && String(z.code).toLowerCase() === code) || null;
}

export function vehicleInZone(vehicle, zone) {
  const vZone = vehicle?.zone || vehicle?.zone_name || '';
  if (!vZone) return false;
  if (sameZone(vZone, canonicalZoneName(zone))) return true;
  return Boolean(zone?.code && String(vZone).trim().toLowerCase() === String(zone.code).toLowerCase());
}

// Keeps what the backend resolved for this zone, dropping vehicles that
// clearly belong to a different known zone.
export function filterZoneVehicles(vehicles, zone, zones = []) {
  return vehicles.filter((v) => {
    if (vehicleInZone(v, zone)) return true;
    const owner = zones.find((z) => vehicleInZone(v, z));
    return !owner;
  });
}

export function isServiceZone(z) {
  const t = String(z?.type || '').toLowerCase();
  const n = String(z?.name || '').toLowerCase();
  return t.includes('service') || t.includes('maintenance') || n.includes('service center');
}

function parseJson(value, fallback) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  return fallback;
}

export function zoneCenter(z) {
  const lat = Number(z.center?.lat ?? z.lat ?? z.latitude);
  const lng = Number(z.center?.lng ?? z.lng ?? z.longitude);
  // The backend fills 28.6315, 77.2197 when a zone has no boundary.
  const placeholder = lat === 28.6315 && lng === 77.2197;
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat && lng && !placeholder) return { lat, lng };
  const pts = parseJson(z.points, []).filter((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng)));
  if (!pts.length) return { lat: null, lng: null };
  return {
    lat: pts.reduce((s, p) => s + Number(p.lat), 0) / pts.length,
    lng: pts.reduce((s, p) => s + Number(p.lng), 0) / pts.length,
  };
}

export function normalizeZone(z) {
  const name = String(z.name || '').trim();
  const city = String(z.city || '').trim();
  const center = zoneCenter(z);
  const count = z.available_vehicles ?? z.bike_count;
  const available = count == null || count === '' ? null : Math.max(0, Number(count) || 0);
  const hours = z.is_24_hours
    ? '24 Hours Open'
    : z.open_time && z.close_time
    ? `${z.open_time} – ${z.close_time}`
    : '';
  return {
    id: String(z.id ?? z.code ?? name),
    zoneId: z.id ?? null,
    code: z.code || '',
    name,
    zoneName: name,
    shortName: name.replace(/\s+zone$/i, '') || name,
    fullLabel: city ? `${name}, ${city}` : name,
    locality: z.locality || '',
    city,
    address: String(z.address || '').trim() || [name, city].filter(Boolean).join(', '),
    phone: [z.phone, z.contact_number].find((p) => p && String(p).replace(/\D/g, '').slice(-10) !== '9876543210') || '',
    hours,
    open_time: z.open_time,
    close_time: z.close_time,
    is_24_hours: Boolean(z.is_24_hours),
    imageUrl: z.image_url || z.image || '',
    map_link: z.map_link || '',
    lat: center.lat,
    lng: center.lng,
    available_vehicles: available,
    bikeCount: available,
    pricing: parseJson(z.pricing, {}),
  };
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => v == null || !Number.isFinite(Number(v)))) return null;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function modelKey(value) {
  return String(value || '').toLowerCase().replace(/^evegah\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function vehicleModelName(v) {
  return String(v?.evegah_model_name || v?.vehicle_model || v?.model || v?.name || '').trim();
}

export function zonePackages(zone) {
  const pricing = zone?.pricing || {};
  const list = Array.isArray(pricing.packages) ? [...pricing.packages] : [];
  if (!list.length && pricing.modelPackages && typeof pricing.modelPackages === 'object') {
    Object.entries(pricing.modelPackages).forEach(([model, pkgs]) => {
      if (Array.isArray(pkgs)) pkgs.forEach((p) => p && list.push({ ...p, model: p.model || model }));
    });
  }
  return list
    .filter(Boolean)
    .map((p, idx) => {
      const name = String(p.name || 'Package').trim();
      const low = name.toLowerCase();
      // Half Day (12h) packages must stay 0.5 day even when duration is missing.
      const isHalfDay = low.includes('half day') || low.includes('half-day') || low.includes('12 hour') || low.includes('12h');
      const rawDur = parseFloat(p.duration ?? p.duration_days ?? 0);
      const duration = isHalfDay ? 0.5 : rawDur > 0 ? rawDur : 1;
      const durationHours = p.duration_hours ? parseFloat(p.duration_hours) : isHalfDay ? 12 : duration * 24;
      return {
        id: String(p.id || `pkg_${idx}`),
        name,
        model: String(p.model || '').trim(),
        price: parseFloat(p.price) || 0,
        deposit: parseFloat(p.deposit) || 0,
        duration,
        duration_hours: durationHours,
      };
    });
}

export function zoneHourly(zone) {
  const pricing = zone?.pricing || {};
  return (Array.isArray(pricing.hourlyPricing) ? pricing.hourlyPricing : []).filter((h) => h && h.status !== false);
}

export function isHourlyZone(zone) {
  const pricing = zone?.pricing || {};
  const model = String(pricing.pricingModel || '').toLowerCase();
  const hourly = zoneHourly(zone);
  const packages = zonePackages(zone);
  // A zone with both hourly pricing and packages still offers its packages.
  if (packages.length > 0) return false;
  if (hourly.length > 0) return true;
  return (model.includes('hour') || model.includes('minute')) && Number(pricing.basePrice) > 0;
}

// Groups real available vehicles by model and attaches model metadata and zone pricing.
export function buildFleet(vehicles, models, zone) {
  const groups = new Map();
  (vehicles || []).forEach((v) => {
    const name = vehicleModelName(v);
    if (!name) return;
    const key = modelKey(name);
    if (!groups.has(key)) groups.set(key, { name, units: [] });
    groups.get(key).units.push(v);
  });

  const packages = zonePackages(zone);
  const hourly = zoneHourly(zone);
  const hourlyZone = isHourlyZone(zone);
  const pricing = zone?.pricing || {};

  return Array.from(groups.entries()).map(([key, group]) => {
    const meta = (models || []).find((m) => modelKey(m.name || m.evegah_model_name) === key) || {};
    const unit = group.units[0];
    const modelPkgs = packages.filter((p) => modelKey(p.model) === key);
    const genericPkgs = packages.filter((p) => !p.model || /^(all|any)/i.test(p.model));
    const candidates = modelPkgs.length ? modelPkgs : genericPkgs;
    const pkg =
      candidates.find((p) => p.duration === 1 || /daily/i.test(p.name)) || candidates[0] || null;
    const rate = hourly.find((h) => modelKey(h.model) === key) || (hourlyZone ? hourly[0] : null);
    const useHourly = Boolean(rate) && (hourlyZone || !pkg);

    let priceNum = null;
    let priceLabel = 'Price on request';
    let priceNote = '';
    let deposit = 0;
    let selectedPackage = null;
    let isHourly = false;

    if (useHourly || (hourlyZone && Number(pricing.basePrice) > 0)) {
      isHourly = true;
      priceNum = parseFloat(rate?.basePrice ?? pricing.basePrice) || 0;
      const extra = parseFloat(rate?.extraPrice ?? pricing.extraPrice) || 0;
      priceLabel = `₹${priceNum}/hr`;
      priceNote = extra ? `+₹${extra} ${rate?.roundingRule || ''}`.trim() : '';
      deposit = parseFloat(rate?.deposit) || 0;
    } else if (pkg) {
      selectedPackage = pkg;
      priceNum = pkg.price;
      deposit = pkg.deposit;
      const d = pkg.duration;
      if (d === 1) priceLabel = `₹${pkg.price}/day`;
      else if (d === 7) priceLabel = `₹${pkg.price}/week`;
      else if (d === 30) priceLabel = `₹${pkg.price}/month`;
      else if (d < 1) priceLabel = `₹${pkg.price}/${pkg.name}`;
      else priceLabel = `₹${pkg.price}/${d} days`;
      if (d > 1) priceNote = `₹${Math.round(pkg.price / d)}/day`;
    } else if (Number(meta.daily_rate || meta.price) > 0) {
      priceNum = Number(meta.daily_rate || meta.price);
      priceLabel = `₹${priceNum}/day`;
      deposit = Number(meta.deposit) || 0;
      selectedPackage = { id: `model_${key}`, name: 'Daily', price: priceNum, deposit, duration: 1 };
    }

    const imagePath = [meta.main_image, meta.vehicle_image, unit.model_main_image, unit.vehicle_image, rate?.imgSrc]
      .find((src) => typeof src === 'string' && src.trim() && !src.startsWith('blob:') && !/^\/?(assets\/)?(City-1|king|nemo|mink|pro-1|fly-1)\.(png|jpg)$/i.test(src));

    return {
      key,
      name: meta.name || group.name,
      meta,
      units: group.units,
      // Units that are In Ride or in Maintenance keep their model visible but are not counted as available.
      availableCount: group.units.filter((v) => {
        const status = String(v?.vehicle_status || v?.status || '').toLowerCase();
        return !status || status === 'available' || status === 'online';
      }).length,
      imagePath: imagePath || null,
      priceNum,
      priceLabel,
      priceNote,
      deposit,
      selectedPackage,
      isHourly,
      packages: candidates,
    };
  });
}

export function publicFleetPath(zone) {
  return `/v1/fleet?zone=${encodeURIComponent(canonicalZoneName(zone))}`;
}

// Older backends either lack /v1/fleet or guard it behind auth.
export function isPublicFleetMissing(err) {
  return err?.status === 404 || err?.status === 401;
}

export function parsePublicFleet(data) {
  if (!data || !Array.isArray(data.vehicles)) throw new Error('Unexpected response from the server.');
  return {
    zone: typeof data.zone === 'string' ? data.zone : '',
    vehicles: data.vehicles,
    models: Array.isArray(data.models) ? data.models : [],
  };
}

export async function loadFleetSource(zone, { get, getToken, loadLegacy }) {
  try {
    return parsePublicFleet(await get(publicFleetPath(zone)));
  } catch (err) {
    if (!isPublicFleetMissing(err)) throw err;
  }
  if (!(await getToken())) {
    const err = new Error('Sign in to see available vehicles.');
    err.status = 401;
    throw err;
  }
  return loadLegacy();
}
