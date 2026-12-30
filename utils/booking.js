import { cleanDay } from './bookingDateTime';
import { isHourlyZone, zonePackages } from './zones';

const DAY_MS = 24 * 3600 * 1000;

export function isHalfDayPackage(pkg) {
  if (!pkg) return false;
  const labelLow = String(pkg.label || pkg.name || '').toLowerCase();
  return (
    Number(pkg.days ?? pkg.duration) === 0.5 ||
    Number(pkg.duration_hours) === 12 ||
    labelLow.includes('half day') ||
    labelLow.includes('half-day') ||
    labelLow.includes('12 hour')
  );
}

export function packageIdFor(days, name = '') {
  if (days === 1) return 'daily';
  if (days === 7) return 'weekly';
  if (days === 30) return 'monthly';
  return `${String(name || 'package').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${days}`;
}

export function durationLabel(days) {
  if (days < 1) return `${Math.round(days * 24)} hrs`;
  if (days === 1) return '24 hrs';
  return `${days} days`;
}

// One option per duration offered in the zone.
export function bookingOptions(zone) {
  if (isHourlyZone(zone)) return [{ id: 'hourly', label: 'Hourly', sub: 'Pay as you ride', days: null }];
  const map = new Map();
  zonePackages(zone)
    .slice()
    .sort((a, b) => a.duration - b.duration)
    .forEach((p) => {
      const halfDay = isHalfDayPackage(p);
      const low = String(p.name || '').toLowerCase();
      const namedHalfDay = low.includes('half day') || low.includes('half-day') || low.includes('12 hour') || low.includes('12h');
      const id = namedHalfDay ? 'half_day' : packageIdFor(p.duration, p.name);
      if (map.has(id)) return;
      const label = id === 'daily' ? 'Daily' : id === 'weekly' ? 'Weekly' : id === 'monthly' ? 'Monthly' : p.name;
      map.set(id, {
        id,
        label,
        sub: halfDay ? '12 hrs' : durationLabel(p.duration),
        days: p.duration,
        duration_hours: p.duration_hours,
        price: p.price,
        deposit: p.deposit,
        model: p.model,
      });
    });
  const list = [...map.values()];
  if (!list.length) return [{ id: 'custom', label: 'Custom', sub: 'Choose dates', days: null }];
  return list;
}

export function defaultOption(options) {
  return options.find((o) => o.id === 'daily') || options[0];
}

export function dropFor(pickupAt, option) {
  if (option) {
    const halfDay = isHalfDayPackage(option);
    const hrs = halfDay ? 12 : Number(option.duration_hours || 0);
    // Half Day and other sub-day packages end a fixed number of hours after pickup,
    // so the return date and time follow every pickup date or time change.
    if (halfDay || (hrs > 0 && hrs < 24)) return pickupAt + hrs * 3600 * 1000;
  }
  if (option?.days) return pickupAt + Math.max(1, Number(option.days)) * DAY_MS;
  return pickupAt + (option?.id === 'hourly' ? 2 * 3600 * 1000 : DAY_MS);
}

export function formatTime(ms) {
  const d = new Date(ms);
  const h = d.getHours();
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function formatDay(ms) {
  return new Date(ms).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDateTime(ms) {
  return `${formatDay(ms)}, ${formatTime(ms)}`;
}

export function withTime(day, hour24, minute) {
  const d = cleanDay(day);
  d.setHours(hour24, parseInt(minute, 10) || 0, 0, 0);
  return d.getTime();
}

// First bookable moment at or after `from` inside the zone's operating hours.
export function nextBookable(from, op) {
  const d = new Date(from);
  d.setSeconds(0, 0);
  const rounded = Math.ceil(d.getMinutes() / 5) * 5;
  d.setMinutes(rounded);
  if (!op || op.is24Hours) return d.getTime();
  const mins = d.getHours() * 60 + d.getMinutes();
  const open = op.openHour * 60 + (op.openMinute || 0);
  const close = op.closeHour * 60 + (op.closeMinute || 0);
  if (close <= open) return d.getTime();
  if (mins < open) return withTime(d, op.openHour, op.openMinute || 0);
  if (mins > close) {
    const next = cleanDay(d);
    next.setDate(next.getDate() + 1);
    return withTime(next, op.openHour, op.openMinute || 0);
  }
  return d.getTime();
}

export function buildTrip(zone, { pickupAt, dropAt, option, flexiEnabled = false }) {
  const p = new Date(pickupAt);
  const d = new Date(dropAt);
  const hourly = option?.id === 'hourly' || isHourlyZone(zone);
  const days = option?.days || Math.max(1, Math.ceil((dropAt - pickupAt) / DAY_MS));
  return {
    pickupName: zone.zoneName || zone.name,
    pickupFullAddress: zone.address || zone.fullLabel || zone.name,
    pickupZone: zone,
    pickupZoneObj: zone,
    pickupZoneName: zone.zoneName || zone.name,
    dropName: zone.zoneName || zone.name,
    dropZone: zone,
    pickupAt,
    dropAt,
    pickupDate: cleanDay(p),
    dropDate: cleanDay(d),
    pickupHour: p.getHours(),
    pickupMinute: String(p.getMinutes()).padStart(2, '0'),
    dropHour: d.getHours(),
    dropMinute: String(d.getMinutes()).padStart(2, '0'),
    packageId: hourly ? 'hourly' : option?.id || 'daily',
    packageName: hourly ? 'Hourly / Minute Rental' : option?.label || 'Daily',
    packageDays: hourly ? 0 : days,
    isHourlyZone: hourly,
    pricingModel: hourly ? 'Hourly Based' : 'Package Based',
    selectedPackage: option || null,
    flexiEnabled,
  };
}

// Aligns the trip length with the plan chosen on the vehicle screen.
export function alignTripWithPlan(trip, vehicle) {
  if (!trip?.pickupAt || !vehicle || vehicle.isHourly) return trip;
  const days = Number(vehicle.packageDuration);
  if (!(days > 0)) return trip;
  const current = trip.selectedPackage;
  if (current?.id === 'custom' && days === 1) return trip;
  if (current?.days === days) return trip;
  const id = packageIdFor(days, vehicle.packageName);
  const option = { id, label: vehicle.packageName || 'Daily', sub: durationLabel(days), days };
  const dropAt = dropFor(trip.pickupAt, option);
  const d = new Date(dropAt);
  return {
    ...trip,
    dropAt,
    dropDate: cleanDay(d),
    dropHour: d.getHours(),
    dropMinute: String(d.getMinutes()).padStart(2, '0'),
    packageId: id,
    packageName: option.label,
    packageDays: days,
    durationDays: days,
    selectedPackage: option,
  };
}
