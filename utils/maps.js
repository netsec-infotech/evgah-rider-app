import * as Location from 'expo-location';
import { cleanAddressText } from './flexiAddressUtils';
import { distanceKm } from './zones';

export const GOOGLE_MAPS_KEY = 'AIzaSyC_Pn12n9hRH5jQdxU7hQUOPDy820ehjwo';

export async function getDeviceLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    const err = new Error('Location permission is off. Enable it in settings to find nearby zones.');
    err.code = 'PERMISSION_DENIED';
    throw err;
  }
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_MAPS_KEY}`);
    const json = await res.json();
    const addr = json?.results?.[0]?.formatted_address;
    if (json?.status === 'OK' && addr) return cleanAddressText(addr);
  } catch (_) {}
  try {
    const [item] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (item) {
      const parts = [item.name || item.street, item.district || item.subregion, item.city].filter(Boolean);
      return cleanAddressText([...new Set(parts)].join(', '));
    }
  } catch (_) {}
  return '';
}

export async function searchPlaces(query) {
  const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&components=country:in&key=${GOOGLE_MAPS_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  if (json?.status && json.status !== 'OK' && json.status !== 'ZERO_RESULTS') {
    throw new Error('Address search is unavailable right now.');
  }
  return json?.predictions || [];
}

export async function placeLocation(placeId) {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=geometry,formatted_address&key=${GOOGLE_MAPS_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  const loc = json?.result?.geometry?.location;
  if (!loc) throw new Error('Could not locate that address.');
  return { lat: loc.lat, lng: loc.lng, address: cleanAddressText(json.result.formatted_address || '') };
}

export async function drivingDistanceKm(a, b) {
  try {
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${a.lat},${a.lng}&destinations=${b.lat},${b.lng}&key=${GOOGLE_MAPS_KEY}`;
    const json = await (await fetch(url)).json();
    const meters = json?.rows?.[0]?.elements?.[0]?.distance?.value;
    if (json?.status === 'OK' && meters) return Math.max(1, parseFloat((meters / 1000).toFixed(1)));
  } catch (_) {}
  const straight = distanceKm(a.lat, a.lng, b.lat, b.lng);
  if (straight == null) throw new Error('Could not measure the delivery distance.');
  return Math.max(1, parseFloat((straight * 1.25).toFixed(1)));
}

export function formatDistance(km) {
  if (km == null) return '';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
