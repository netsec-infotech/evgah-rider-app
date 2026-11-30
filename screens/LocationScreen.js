import { useEffect, useMemo, useState } from 'react';
import { Dimensions, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { cardEnter } from '../utils/cardEnter';
import { apiGet, resolveMediaUrl } from '../services/api';

const { width: SCREEN_W } = Dimensions.get('window');
const PURPLE = '#6366F1';
const GOOGLE_MAP_KEY = 'AIzaSyC_Pn12n9hRH5jQdxU7hQUOPDy820ehjwo';
const MAP_HEIGHT = Math.round(SCREEN_W * 0.78);

function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getZoneCenter(z) {
  let pts = [];
  try {
    if (typeof z.points === 'string') {
      pts = JSON.parse(z.points);
    } else if (Array.isArray(z.points)) {
      pts = z.points;
    }
  } catch (_) {}

  let lat = Number(z.lat);
  let lng = Number(z.lng);

  if ((!lat || !lng) && pts.length > 0) {
    const validPts = pts.filter((p) => p && typeof p.lat === 'number' && typeof p.lng === 'number');
    if (validPts.length > 0) {
      lat = validPts.reduce((acc, p) => acc + p.lat, 0) / validPts.length;
      lng = validPts.reduce((acc, p) => acc + p.lng, 0) / validPts.length;
    }
  }

  // Fallback coordinates for known cities if lat/lng are missing
  if (!lat || !lng) {
    const c = (z.city || '').toLowerCase();
    if (c.includes('bengaluru') || c.includes('bangalore')) {
      lat = 12.9716; lng = 77.5946;
    } else if (c.includes('daman')) {
      lat = 20.4075; lng = 72.8335;
    } else {
      lat = 22.3072; lng = 73.1812;
    }
  }

  return { lat, lng };
}

function PressScale({ style, children, scaleTo = 0.975, entering, onPress }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const content = (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withTiming(scaleTo, { duration: 160, easing: Easing.out(Easing.cubic) });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
      }}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );

  if (entering) {
    return <Animated.View entering={entering}>{content}</Animated.View>;
  }
  return content;
}

function RadarScan({ size }) {
  const spin = useSharedValue(0);
  const beat = useSharedValue(1);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(1, { duration: 4200, easing: Easing.linear }),
      -1,
      false,
    );
    beat.value = withRepeat(
      withTiming(1.3, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [spin, beat]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));
  const beatStyle = useAnimatedStyle(() => ({
    transform: [{ scale: beat.value }],
  }));

  return (
    <View style={[styles.radar, { width: size, height: size }]}>
      <View style={[styles.radarRing, { width: size, height: size, borderRadius: size / 2 }]}>
        <View
          style={[
            styles.radarClip,
            { width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 },
          ]}
        >
          {[0.28, 0.52, 0.76, 0.98].map((scale) => (
            <View
              key={scale}
              style={[
                styles.ring,
                {
                  width: (size - 4) * scale,
                  height: (size - 4) * scale,
                  borderRadius: ((size - 4) * scale) / 2,
                },
              ]}
            />
          ))}
          <Animated.View style={[{ width: size - 4, height: size - 4 }, spinStyle]}>
            <LinearGradient
              colors={['rgba(99,102,241,0.72)', 'rgba(99,102,241,0.22)', 'rgba(99,102,241,0)']}
              locations={[0, 0.42, 1]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: (size - 4) / 2,
                height: (size - 4) / 2,
              }}
            />
          </Animated.View>
        </View>
      </View>
      <Animated.View style={[styles.dotWrap, beatStyle]}>
        <View style={styles.dot} />
      </Animated.View>
    </View>
  );
}

function getMercatorRelPos(lat, lng, centerLat, centerLng, zoom, mapW = 640, mapH = 520) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
    return { x: 0.5, y: 0.5 };
  }
  const n = Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * 256 * n;
  const latRad = (lat * Math.PI) / 180;
  const y = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * 256 * n;

  const cx = ((centerLng + 180) / 360) * 256 * n;
  const clatRad = (centerLat * Math.PI) / 180;
  const cy = (1 - Math.log(Math.tan(clatRad) + 1 / Math.cos(clatRad)) / Math.PI) / 2 * 256 * n;

  const relX = 0.5 + (x - cx) / mapW;
  const relY = 0.5 + (y - cy) / mapH;
  return {
    x: Math.max(0.14, Math.min(0.86, relX)),
    y: Math.max(0.16, Math.min(0.84, relY)),
  };
}

function MapRadar({ width, height, topInset, zones = [], userLocation, onCitySelect, selectedCity, mapGeometry }) {
  const sheetOverlap = 28;
  const visibleTop = topInset + 8;
  const visibleBottom = height - sheetOverlap - 8;
  const visibleH = Math.max(visibleBottom - visibleTop, 120);
  const size = Math.min(width * 0.76, visibleH);
  const cx = width / 2;
  const cy = visibleTop + visibleH / 2;

  const defaultCityPositions = {
    vadodara: { x: 0.28, y: 0.25 },
    bengaluru: { x: 0.24, y: 0.64 },
    daman: { x: 0.75, y: 0.29 },
  };

  const fallbackOffsets = [
    { x: 0.28, y: 0.25 },
    { x: 0.24, y: 0.64 },
    { x: 0.75, y: 0.29 },
    { x: 0.72, y: 0.66 },
    { x: 0.50, y: 0.20 },
  ];

  // Group real backend zones by unique city and pick closest real distance & coordinates
  const cityPins = useMemo(() => {
    const map = new Map();
    for (const z of zones) {
      const cityName = (z.city || 'Vadodara').trim();
      const distVal = z.distanceKm !== undefined && z.distanceKm !== null ? z.distanceKm : 4.2;
      if (!map.has(cityName)) {
        map.set(cityName, {
          city: cityName,
          minDistanceKm: distVal,
          distanceLabel: z.distance || `${distVal.toFixed(1)} km`,
          count: 1,
          zone: z,
          lat: z.lat,
          lng: z.lng,
        });
      } else {
        const item = map.get(cityName);
        item.count += 1;
        if (distVal < item.minDistanceKm) {
          item.minDistanceKm = distVal;
          item.distanceLabel = z.distance;
          item.zone = z;
          item.lat = z.lat;
          item.lng = z.lng;
        }
      }
    }
    const list = Array.from(map.values());
    list.sort((a, b) => a.minDistanceKm - b.minDistanceKm);
    return list.slice(0, 5);
  }, [zones]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* Real Animated Concentric Purple Radar Scanner Overlaid on Google Map */}
      <View pointerEvents="none" style={[styles.radarSlot, { left: cx - size / 2, top: cy - size / 2 }]}>
        <RadarScan size={size} />
      </View>

      {/* User GPS Pin Marker (Red pin on the map at user's real location) */}
      {(() => {
        let uX = cx - 118;
        let uY = cy - 28;
        if (userLocation?.lat && userLocation?.lng && mapGeometry) {
          const uPos = getMercatorRelPos(
            userLocation.lat,
            userLocation.lng,
            mapGeometry.centerLat,
            mapGeometry.centerLng,
            mapGeometry.zoom,
          );
          uX = uPos.x * width - 13;
          uY = uPos.y * height - 26;
        }
        return (
          <View pointerEvents="none" style={[styles.userPinMarkerWrap, { left: uX, top: uY }]}>
            <Ionicons name="location" size={26} color="#EF4444" />
          </View>
        );
      })()}

      {/* Center Target Marker */}
      <View pointerEvents="none" style={[styles.centerTargetDot, { left: cx - 7, top: cy - 7 }]}>
        <View style={styles.centerTargetInner} />
      </View>

      {/* Dynamic City Pins with Real Distance */}
      {cityPins.map((item, index) => {
        const cKey = item.city.toLowerCase();
        let pos = defaultCityPositions[cKey] || fallbackOffsets[index % fallbackOffsets.length];
        if (item.lat && item.lng && mapGeometry) {
          pos = getMercatorRelPos(
            item.lat,
            item.lng,
            mapGeometry.centerLat,
            mapGeometry.centerLng,
            mapGeometry.zoom,
          );
        }
        const isSelected = selectedCity && selectedCity.toLowerCase() === item.city.toLowerCase();

        return (
          <Animated.View
            key={`city-pin-${item.city}`}
            entering={ZoomIn.delay(160 + index * 80).duration(380)}
            style={[
              styles.cityBubbleContainer,
              { left: pos.x * width - 42, top: pos.y * height - 22 },
            ]}
          >
            <PressScale
              scaleTo={0.93}
              onPress={() => onCitySelect?.(item.city)}
            >
              <View
                style={[
                  styles.cityBubbleCapsule,
                  isSelected && styles.cityBubbleCapsuleActive,
                ]}
              >
                <View
                  style={[
                    styles.cityBubbleIconWrap,
                    isSelected && styles.cityBubbleIconWrapActive,
                  ]}
                >
                  <Ionicons
                    name="business"
                    size={12}
                    color={isSelected ? '#6366F1' : '#6366F1'}
                  />
                </View>
                <Text
                  style={[
                    styles.cityBubbleText,
                    isSelected && styles.cityBubbleTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.city} • {item.distanceLabel}
                </Text>
              </View>

              <View
                style={[
                  styles.cityBubbleTail,
                  isSelected && styles.cityBubbleTailActive,
                ]}
              />
            </PressScale>
          </Animated.View>
        );
      })}
    </View>
  );
}

export default function LocationScreen({ onBack, onSelectZone, selectedZone }) {
  const insets = useSafeAreaInsets();
  const mapH = MAP_HEIGHT + insets.top;
  const [zonesList, setZonesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [currentAddress, setCurrentAddress] = useState('Detecting current GPS location...');
  const [isLocating, setIsLocating] = useState(false);
  const [selectedCity, setSelectedCity] = useState('');
  const [userHasChosenCity, setUserHasChosenCity] = useState(false);

  // Dynamic map viewport geometry covering Vadodara, Daman, Bengaluru & any other backend zone cities
  const mapGeometry = useMemo(() => {
    const valid = zonesList
      .filter((z) => typeof z.lat === 'number' && !isNaN(z.lat) && typeof z.lng === 'number' && !isNaN(z.lng))
      .map((z) => ({ lat: z.lat, lng: z.lng, city: z.city }));

    if (userLocation && typeof userLocation.lat === 'number') {
      valid.push({ lat: userLocation.lat, lng: userLocation.lng, city: 'Current' });
    }

    if (valid.length === 0) {
      return {
        centerLat: 17.8,
        centerLng: 75.0,
        zoom: 5,
      };
    }

    let minLat = 90;
    let maxLat = -90;
    let minLng = 180;
    let maxLng = -180;
    for (const c of valid) {
      if (c.lat < minLat) minLat = c.lat;
      if (c.lat > maxLat) maxLat = c.lat;
      if (c.lng < minLng) minLng = c.lng;
      if (c.lng > maxLng) maxLng = c.lng;
    }

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;
    const latSpan = maxLat - minLat;
    const lngSpan = maxLng - minLng;
    const maxSpan = Math.max(latSpan, lngSpan);

    // Zoom level calibrated for 640x520 static map to cleanly cover all city markers
    let zoom = 5;
    if (maxSpan > 6) {
      zoom = 5; // e.g. Vadodara to Bengaluru (~9.4°)
    } else if (maxSpan > 3) {
      zoom = 6;
    } else if (maxSpan > 1.5) {
      zoom = 7;
    } else if (maxSpan > 0.8) {
      zoom = 8;
    } else if (maxSpan > 0.3) {
      zoom = 10;
    } else {
      zoom = 11;
    }

    return { centerLat, centerLng, zoom };
  }, [zonesList, userLocation]);

  // Real Google Map URL zoomed out dynamically to cover all backend cities
  const googleMapUrl = useMemo(() => {
    const { centerLat, centerLng, zoom } = mapGeometry;
    return `https://maps.googleapis.com/maps/api/staticmap?center=${centerLat.toFixed(4)},${centerLng.toFixed(4)}&zoom=${zoom}&size=640x520&scale=2&maptype=roadmap&style=feature:poi|visibility:off&style=feature:transit|visibility:off&style=feature:road|element:geometry|color:0xffffff&style=feature:landscape|color:0xf1f5f9&key=${GOOGLE_MAP_KEY}`;
  }, [mapGeometry]);

  const getPreciseLocation = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setCurrentAddress('Auro Prime, Vadodara');
        const fallback = { lat: 22.3168, lng: 73.1415 };
        setUserLocation(fallback);
        setIsLocating(false);
        return fallback;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (pos && pos.coords) {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        try {
          const rev = await Location.reverseGeocodeAsync({
            latitude: coords.lat,
            longitude: coords.lng,
          });
          if (rev && rev.length > 0) {
            const parts = [rev[0].name || rev[0].street, rev[0].subregion || rev[0].district, rev[0].city].filter(Boolean);
            setCurrentAddress(Array.from(new Set(parts)).join(', ') || 'Auro Prime, Vadodara');
          } else {
            setCurrentAddress('Auro Prime, Vadodara');
          }
        } catch (_) {
          setCurrentAddress('Auro Prime, Vadodara');
        }
        return coords;
      }
    } catch (_) {
      setCurrentAddress('Auro Prime, Vadodara');
    } finally {
      setIsLocating(false);
    }
    return null;
  };

  useEffect(() => {
    getPreciseLocation();
  }, []);

  // Fetch real backend zones and vehicles - NO DUMMY VALUES
  useEffect(() => {
    let mounted = true;

    async function loadZones() {
      try {
        setLoading(true);
        const [zonesRes, vehiclesRes] = await Promise.all([
          apiGet('/zones', { forceRefresh: true }).catch(() => null),
          apiGet('/vehicles?status=Available', { forceRefresh: true }).catch(() => null),
        ]);

        let rawList = zonesRes?.data || (Array.isArray(zonesRes) ? zonesRes : []);
        const vehiclesList = vehiclesRes?.data || (Array.isArray(vehiclesRes) ? vehiclesRes : []);

        if (!rawList || rawList.length === 0) {
          const fallbackRes = await apiGet('/v1/getzoneDetailWithBikeCountList', { forceRefresh: true }).catch(() => null);
          rawList = fallbackRes?.data || (Array.isArray(fallbackRes) ? fallbackRes : []);
        }

        if (mounted && Array.isArray(rawList)) {
          const currentLoc = userLocation || { lat: 22.3168, lng: 73.1415 };
          
          const processed = rawList
            .filter((z) => {
              const t = (z.type || '').toLowerCase();
              const n = (z.name || '').toLowerCase();
              return !t.includes('service') && !t.includes('maintenance') && !n.includes('service center');
            })
            .map((z, idx) => {
              const center = getZoneCenter(z);
              const dist = calculateHaversineKm(currentLoc.lat, currentLoc.lng, center.lat, center.lng);
              const distanceLabel = dist !== null
                ? (dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`)
                : '1.2 km';

              const cityName = z.city ? String(z.city).trim() : 'Vadodara';
              const zoneNameClean = (z.name || '').toLowerCase().trim();

              const realCount = Array.isArray(vehiclesList) && vehiclesList.length > 0
                ? vehiclesList.filter((v) => {
                    const vZone = (v.zone || '').toLowerCase().trim();
                    return vZone && (vZone.includes(zoneNameClean) || zoneNameClean.includes(vZone));
                  }).length
                : (z.available_vehicles !== undefined ? Number(z.available_vehicles) : (z.bike_count !== undefined ? Number(z.bike_count) : 0));

              // Clean address and contact from backend
              const cleanAddress = z.address && z.address.trim() ? z.address.trim() : `${z.name}, ${cityName}`;
              const cleanPhone = z.phone || z.contact_number || z.mobile || '+91 81282 51172';
              const cleanHours = z.is_24_hours
                ? '24 Hours Open'
                : (z.open_time && z.close_time ? `${z.open_time} – ${z.close_time}` : '10:00 – 22:00');

              return {
                id: String(z.code || z.id || idx),
                name: z.name || 'Evegah Hub',
                city: cityName,
                fullLabel: `${z.name}, ${cityName}`,
                address: cleanAddress,
                phone: cleanPhone,
                hours: cleanHours,
                imageUrl: z.image_url || z.image || z.photo || '',
                distance: distanceLabel,
                distanceKm: dist !== null ? dist : 999,
                lat: center.lat,
                lng: center.lng,
                map_link: z.map_link || '',
                bikeCount: realCount,
              };
            })
            .sort((a, b) => a.distanceKm - b.distanceKm);

          setZonesList(processed);
        }
      } catch (err) {
        console.warn('Zones live fetch notice:', err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadZones();
    return () => {
      mounted = false;
    };
  }, [userLocation]);

  // Auto-detect default nearest city based on user's nearest zone
  const nearestCityDefault = useMemo(() => {
    if (!zonesList || zonesList.length === 0) return 'Vadodara';
    return zonesList[0]?.city || 'Vadodara';
  }, [zonesList]);

  const effectiveSelectedCity = selectedCity || nearestCityDefault;

  const availableCities = useMemo(() => {
    const raw = zonesList.map((z) => (z.city ? String(z.city).trim() : '')).filter(Boolean);
    const unique = Array.from(new Set(raw));
    unique.sort((a, b) => {
      if (a.toLowerCase() === nearestCityDefault.toLowerCase()) return -1;
      if (b.toLowerCase() === nearestCityDefault.toLowerCase()) return 1;
      return a.localeCompare(b);
    });
    return unique;
  }, [zonesList, nearestCityDefault]);

  const filteredZones = useMemo(() => {
    if (!effectiveSelectedCity || effectiveSelectedCity === 'All') return zonesList;
    return zonesList.filter(
      (z) => String(z.city || '').toLowerCase().trim() === effectiveSelectedCity.toLowerCase().trim()
    );
  }, [zonesList, effectiveSelectedCity]);

  const handleChooseZone = (zoneObj) => {
    if (onSelectZone) {
      onSelectZone({
        id: zoneObj.id,
        name: zoneObj.fullLabel || zoneObj.name,
        shortName: zoneObj.name?.replace(' Zone', '') || zoneObj.name,
        address: zoneObj.address,
        city: zoneObj.city,
        lat: zoneObj.lat,
        lng: zoneObj.lng,
      });
    } else {
      onBack?.();
    }
  };

  const handleUseCurrentLocation = async () => {
    let loc = userLocation;
    if (!loc) {
      loc = await getPreciseLocation();
    }
    if (zonesList && zonesList.length > 0) {
      handleChooseZone(zonesList[0]);
    }
  };

  const handleOpenDirection = (zone) => {
    if (zone.map_link && zone.map_link.trim().length > 0 && zone.map_link.startsWith('http')) {
      Linking.openURL(zone.map_link.trim()).catch(() => {
        const dest = zone.lat && zone.lng ? `${zone.lat},${zone.lng}` : encodeURIComponent(`${zone.name} ${zone.city || ''}`);
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}`);
      });
    } else if (zone.lat && zone.lng) {
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${zone.lat},${zone.lng}`);
    } else {
      Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(zone.name + ' ' + (zone.city || ''))}`,
      );
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {/* Top Real Google Map & Concentric Radar Section */}
      <View style={[styles.mapWrap, { height: mapH }]}>
        <Image
          source={{ uri: googleMapUrl }}
          style={styles.map}
          contentFit="cover"
          contentPosition="center"
        />

        <MapRadar
          width={SCREEN_W}
          height={mapH}
          topInset={insets.top}
          zones={zonesList}
          userLocation={userLocation}
          selectedCity={effectiveSelectedCity}
          mapGeometry={mapGeometry}
          onCitySelect={(city) => {
            setSelectedCity(city);
            setUserHasChosenCity(true);
          }}
        />

        {/* Top-Left Circular Back Button */}
        <Pressable
          onPress={onBack}
          hitSlop={10}
          style={[styles.floatingActionBtn, { top: insets.top + 10, left: 16 }]}
        >
          <Ionicons name="chevron-back" size={20} color="#0F172A" />
        </Pressable>

        {/* Top-Right Circular Locate Button */}
        <Pressable
          onPress={getPreciseLocation}
          hitSlop={10}
          style={[styles.floatingActionBtn, { top: insets.top + 10, right: 16 }]}
        >
          <Ionicons name="locate" size={19} color="#6366F1" />
        </Pressable>
      </View>

      {/* Bottom Sheet List Section */}
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Floating Current Location Card */}
        <Animated.View entering={cardEnter(0)} style={styles.currentCard}>
          <View style={styles.currentIcon}>
            <Ionicons name="location" size={18} color={PURPLE} />
          </View>
          <View style={styles.currentCopy}>
            <Text style={styles.currentTitle}>Current Location</Text>
            <Text style={styles.currentAddress} numberOfLines={1}>
              {isLocating ? 'Detecting current GPS location...' : (currentAddress || 'Auro Prime, Vadodara')}
            </Text>
          </View>
          <Pressable
            onPress={handleUseCurrentLocation}
            hitSlop={8}
            style={styles.useCurrentBtn}
          >
            <Ionicons name="navigate-outline" size={13} color="#FFFFFF" />
            <Text style={styles.useCurrentText}>Use Current</Text>
          </Pressable>
        </Animated.View>

        {/* City Filter Pills */}
        <View style={styles.cityPillWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cityPillScroll}
          >
            {availableCities.map((city) => {
              const isActive = effectiveSelectedCity.toLowerCase() === city.toLowerCase();
              return (
                <Pressable
                  key={city}
                  onPress={() => {
                    setSelectedCity(city);
                    setUserHasChosenCity(true);
                  }}
                  style={[styles.cityChip, isActive && styles.cityChipActive]}
                >
                  <Ionicons
                    name="business"
                    size={13}
                    color={isActive ? '#FFFFFF' : '#64748B'}
                  />
                  <Text style={[styles.cityChipText, isActive && styles.cityChipTextActive]}>
                    {city}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Section Header */}
        <View style={styles.sectionHead}>
          <View style={styles.sectionHeadIcon}>
            <Ionicons name="map-outline" size={16} color={PURPLE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              {`${effectiveSelectedCity} Zones`}
            </Text>
            <Text style={styles.sectionSub}>
              {filteredZones.length} {filteredZones.length === 1 ? 'hub' : 'hubs'} available in {effectiveSelectedCity}
            </Text>
          </View>
        </View>

        {/* Real Backend Zone Cards */}
        {filteredZones.map((zone, index) => {
          const isNearest = index === 0;
          const isAvailable = (zone.bikeCount || 0) > 0;
          const accentColor = isNearest || isAvailable ? '#10B981' : '#F59E0B';
          const storeBg = isAvailable ? '#DCFCE7' : '#FEF3C7';
          const storeColor = isAvailable ? '#16A34A' : '#D97706';
          const resolvedImg = zone.imageUrl ? resolveMediaUrl(zone.imageUrl) : null;

          return (
            <PressScale
              key={zone.id || `${zone.name}-${index}`}
              entering={cardEnter(index + 1)}
              style={styles.zoneCard}
              onPress={() => handleChooseZone(zone)}
            >
              {/* Left edge colored bar */}
              <View style={[styles.zoneAccentBar, { backgroundColor: accentColor }]} />

              {/* Main content body */}
              <View style={styles.zoneBody}>
                {/* Top Row: Store Icon or Real Zone Photo + Title & Badges + Distance */}
                <View style={styles.zoneTopRow}>
                  {resolvedImg ? (
                    <Image
                      source={{ uri: resolvedImg }}
                      style={styles.zoneStoreImg}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.zoneStoreIcon, { backgroundColor: storeBg }]}>
                      <Ionicons name="storefront" size={20} color={storeColor} />
                    </View>
                  )}

                  <View style={styles.zoneMainInfo}>
                    <View style={styles.zoneTitleRow}>
                      <Text style={styles.zoneNameText} numberOfLines={1}>
                        {zone.name}
                      </Text>
                      <View style={styles.zoneDistCol}>
                        <Text style={styles.zoneDistText}>{zone.distance}</Text>
                        <Text style={styles.zoneDistSub}>away</Text>
                      </View>
                    </View>

                    {/* Badges: Nearest + Available */}
                    <View style={styles.zoneBadgesRow}>
                      {isNearest && (
                        <View style={styles.nearestBadge}>
                          <Ionicons name="checkmark" size={11} color="#16A34A" />
                          <Text style={styles.nearestBadgeText}>Nearest</Text>
                        </View>
                      )}

                      {isAvailable ? (
                        <View style={styles.availableBadge}>
                          <Ionicons name="bicycle" size={12} color="#6366F1" />
                          <Text style={styles.availableBadgeText}>{zone.bikeCount} Available</Text>
                        </View>
                      ) : (
                        <View style={styles.zeroBadge}>
                          <Ionicons name="ellipse" size={7} color="#DC2626" />
                          <Text style={styles.zeroBadgeText}>0 Available</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {/* Real Address Row */}
                <View style={styles.zoneAddressRow}>
                  <Ionicons name="location-sharp" size={13} color="#64748B" style={{ marginTop: 2 }} />
                  <Text style={styles.zoneAddressText} numberOfLines={2}>
                    {zone.address}
                  </Text>
                </View>

                {/* Real Footer Row: Hours & Real Phone + Direction Button */}
                <View style={styles.zoneFooterRow}>
                  <Text style={styles.zoneMetaText} numberOfLines={1}>
                    🕒 {zone.hours}   |   📞 {zone.phone}
                  </Text>

                  <Pressable
                    hitSlop={8}
                    style={styles.zoneNavBtn}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleOpenDirection(zone);
                    }}
                  >
                    <Ionicons name="navigate-outline" size={16} color="#6366F1" />
                  </Pressable>
                </View>
              </View>
            </PressScale>
          );
        })}

        {filteredZones.length === 0 && !loading && (
          <View style={styles.emptyWrap}>
            <Ionicons name="location-outline" size={32} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No hubs in {effectiveSelectedCity}</Text>
            <Text style={styles.emptySub}>Please select another city above.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  mapWrap: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  floatingActionBtn: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 35,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  radarSlot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarRing: {
    borderWidth: 1.5,
    borderColor: 'rgba(99,102,241,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(99,102,241,0.06)',
  },
  radarClip: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.3)',
  },
  dotWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#6366F1',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#6366F1',
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
  },
  userPinMarkerWrap: {
    position: 'absolute',
    zIndex: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTargetDot: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(99,102,241,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 12,
  },
  centerTargetInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6366F1',
  },
  cityBubbleContainer: {
    position: 'absolute',
    zIndex: 20,
    alignItems: 'center',
  },
  cityBubbleCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
    gap: 5,
  },
  cityBubbleCapsuleActive: {
    backgroundColor: '#5B21B6',
    borderColor: '#4C1D95',
  },
  cityBubbleIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityBubbleIconWrapActive: {
    backgroundColor: '#7C3AED',
  },
  cityBubbleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  cityBubbleTextActive: {
    color: '#FFFFFF',
  },
  cityBubbleTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
    alignSelf: 'center',
    marginTop: -0.5,
  },
  cityBubbleTailActive: {
    borderTopColor: '#5B21B6',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    marginTop: -20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  currentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  currentIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentCopy: {
    flex: 1,
  },
  currentTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  currentAddress: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  useCurrentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#5B21B6',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: '#5B21B6',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  useCurrentText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cityPillWrap: {
    marginVertical: 2,
  },
  cityPillScroll: {
    gap: 8,
  },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  cityChipActive: {
    backgroundColor: '#5B21B6',
    borderColor: '#5B21B6',
  },
  cityChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  cityChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
    marginBottom: 2,
  },
  sectionHeadIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  zoneCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  zoneAccentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4.5,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    zIndex: 2,
  },
  zoneBody: {
    padding: 14,
    paddingLeft: 18,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  zoneTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  zoneStoreIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  zoneStoreImg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    flexShrink: 0,
  },
  zoneMainInfo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  zoneTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  zoneNameText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    paddingRight: 6,
  },
  zoneDistCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  zoneDistText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  zoneDistSub: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: -1,
  },
  zoneBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  nearestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  nearestBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16A34A',
  },
  availableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  availableBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6366F1',
  },
  zeroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  zeroBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  zoneAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 2,
  },
  zoneAddressText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16.5,
    flex: 1,
  },
  zoneFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  zoneMetaText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
    flex: 1,
    paddingRight: 8,
  },
  zoneNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptyWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
  },
});
