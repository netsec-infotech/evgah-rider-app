import { apiGet, getAuthToken, resolveMediaUrl, unwrap } from './api';
import {
  buildFleet,
  canonicalZoneName,
  filterZoneVehicles,
  findZone,
  isPublicFleetMissing,
  isServiceZone,
  loadFleetSource,
  parsePublicFleet,
  publicFleetPath,
  modelKey,
  normalizeZone,
  vehicleInZone,
} from '../utils/zones';
import { VEHICLE_RANGE, VEHICLE_RANGE_KM } from '../utils/vehicleRange';

const LOCAL_IMAGES = {
  mink: require('../assets/home/vehicle-mink.png'),
  city: require('../assets/home/vehicle-city.png'),
  fly: require('../assets/home/vehicle-fly.png'),
  pro: require('../assets/home/vehicle-pro.png'),
};

export function localVehicleImage(name) {
  const key = modelKey(name);
  const hit = Object.keys(LOCAL_IMAGES).find((k) => key === k || key.split(' ').includes(k));
  return LOCAL_IMAGES[hit] || LOCAL_IMAGES.city;
}

function asList(res) {
  const data = unwrap(res);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.vehicles)) return data.vehicles;
  if (Array.isArray(data?.zones)) return data.zones;
  throw new Error('Unexpected response from the server.');
}

export async function fetchZones({ forceRefresh = false } = {}) {
  const opts = { forceRefresh, timeout: 30000 };
  let raw;
  try {
    raw = asList(await apiGet('/v1/getzoneDetailWithBikeCountList', opts));
  } catch (err) {
    if (!(await getAuthToken())) throw err;
    raw = asList(await apiGet('/zones', opts));
  }
  return raw.filter((z) => z && z.name && !isServiceZone(z)).map(normalizeZone);
}

export async function fetchZoneVehicles(zone, { forceRefresh = false, zones = [] } = {}) {
  const name = canonicalZoneName(zone);
  const opts = { forceRefresh, timeout: 30000 };
  // Fetch all vehicles assigned to the zone so every assigned model stays visible,
  // including models whose units are temporarily In Ride or in Maintenance.
  const path = `/vehicles?zone=${encodeURIComponent(name)}`;
  let list = filterZoneVehicles(asList(await apiGet(path, opts)), zone, zones);
  // Older deployments may store the zone code or a variant spelling.
  if (list.length === 0) {
    const all = asList(await apiGet('/vehicles', opts));
    list = filterZoneVehicles(all, zone, zones);
  }
  // If the all-vehicles calls returned nothing for this zone, retry the Available filter.
  if (list.length === 0) {
    const avail = asList(await apiGet('/vehicles?status=Available', opts));
    list = avail.filter((v) => vehicleInZone(v, zone));
  }
  return list;
}

export function toVehicleCard(entry, zone) {
  const m = entry.meta;
  const remote = entry.imagePath ? resolveMediaUrl(entry.imagePath) : null;
  const speed = m.top_speed || m.topSpeed || '';
  const zoneName = canonicalZoneName(zone);
  return {
    id: String(m.id || entry.key),
    modelId: m.id,
    name: entry.name,
    tag: m.category || entry.units[0]?.vehicle_category || 'E-Scooter',
    category: m.category || entry.units[0]?.vehicle_category || 'E-Scooter',
    edition: m.tagline || '',
    line: m.description || m.tagline || '',
    price: entry.priceLabel,
    priceNum: entry.priceNum ?? 0,
    hasPrice: entry.priceNum != null,
    packagePrice: entry.priceNum ?? 0,
    packageDuration: entry.isHourly ? 0 : entry.selectedPackage?.duration || 1,
    packageName: entry.isHourly ? 'Hourly / Minute Rental' : entry.selectedPackage?.name || 'Daily',
    emi: entry.priceNote,
    km: m.range || VEHICLE_RANGE,
    range: m.range || VEHICLE_RANGE,
    rangeNum: parseInt(m.range, 10) || VEHICLE_RANGE_KM,
    fuel: 'Electric',
    Zone: zoneName,
    zone: zoneName,
    speed,
    speedNum: parseInt(speed, 10) || 0,
    deposit: entry.deposit,
    image: remote ? { uri: remote } : localVehicleImage(entry.name),
    fallbackImage: localVehicleImage(entry.name),
    rawModel: m,
    isHourly: entry.isHourly,
    selectedPackage: entry.selectedPackage,
    packages: entry.packages,
    availableCount: entry.availableCount,
    battery: m.battery_capacity,
    motor: m.motor_power,
    charge: m.charging_time,
    load: m.load_capacity,
    batteryType: m.battery_type,
    brakes: m.brakes,
    wheels: m.wheel_size,
    water: m.water_resistance,
    about: m.description,
  };
}

const publicOpts = (forceRefresh = false) => ({ forceRefresh, timeout: 30000, anonymous: true });

export async function fetchZoneFleet(target, { forceRefresh = false } = {}) {
  const zones = await fetchZones({ forceRefresh });
  const label = canonicalZoneName(target);
  const zone = findZone(zones, target) || (target?.zoneName ? target : label ? normalizeZone({ name: label }) : null);
  if (!zone) {
    const err = new Error('This zone is no longer available. Please choose another zone.');
    err.code = 'ZONE_NOT_FOUND';
    throw err;
  }
  const source = await loadFleetSource(zone, {
    get: async (path) => unwrap(await apiGet(path, publicOpts(forceRefresh))),
    getToken: getAuthToken,
    loadLegacy: async () => {
      const [vehicles, models] = await Promise.all([
        fetchZoneVehicles(zone, { forceRefresh, zones }),
        apiGet('/vehicles/models', { forceRefresh, timeout: 30000 }).then(asList).catch(() => []),
      ]);
      return { vehicles, models };
    },
  });
  const resolved = (source.zone && findZone(zones, source.zone)) || zone;
  return {
    zone: resolved,
    vehicles: buildFleet(source.vehicles, source.models, resolved).map((entry) => toVehicleCard(entry, resolved)),
  };
}

export async function fetchZoneModels(zone) {
  if (canonicalZoneName(zone)) {
    try {
      return parsePublicFleet(unwrap(await apiGet(publicFleetPath(zone), publicOpts()))).models;
    } catch (err) {
      if (!isPublicFleetMissing(err)) throw err;
    }
  }
  if (!(await getAuthToken())) return [];
  return asList(await apiGet('/vehicles/models', { timeout: 30000 }));
}

export function packagePriceLabel(pkg) {
  const d = pkg.duration;
  if (d === 1) return `₹${pkg.price}/day`;
  if (d === 7) return `₹${pkg.price}/week`;
  if (d === 30) return `₹${pkg.price}/month`;
  if (d < 1) return `₹${pkg.price}/${pkg.name}`;
  return `₹${pkg.price}/${d} days`;
}

export function withPackage(card, pkg) {
  if (!pkg) return card;
  return {
    ...card,
    selectedPackage: pkg,
    price: packagePriceLabel(pkg),
    priceNum: pkg.price,
    hasPrice: true,
    packagePrice: pkg.price,
    packageDuration: pkg.duration,
    packageName: pkg.name,
    deposit: pkg.deposit,
    emi: pkg.duration > 1 ? `₹${Math.round(pkg.price / pkg.duration)}/day` : '',
    isHourly: false,
  };
}

export function matchTripPackage(card, trip) {
  const days = trip?.selectedPackage?.days;
  if (!days || !card.packages?.length) return card;
  const pkg = card.packages.find((p) => p.duration === days);
  return pkg ? withPackage(card, pkg) : card;
}
