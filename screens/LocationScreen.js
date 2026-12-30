import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Card, Chip, Hero, Loading, Screen, SectionTitle, StateView, useCompact } from '../components/ui';
import { parseOperatingHours } from '../components/AnalogClockPicker';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, shadows, spacing, typography } from '../theme';
import { resolveMediaUrl } from '../services/api';
import { fetchZones } from '../services/fleet';
import { distanceKm, sameZone } from '../utils/zones';
import { GOOGLE_MAPS_KEY, formatDistance, getDeviceLocation, reverseGeocode } from '../utils/maps';

function staticMapUrl(zones, user) {
  const points = zones.filter((z) => z.lat && z.lng);
  if (!points.length && !user) return null;
  const markers = points.map((z) => `${z.lat.toFixed(5)},${z.lng.toFixed(5)}`).join('|');
  const params = [
    'size=640x320',
    'scale=2',
    'style=feature:poi|visibility:off',
    markers ? `markers=color:0x5B21B6|${markers}` : '',
    user ? `markers=color:0x2563EB|size:small|${user.lat.toFixed(5)},${user.lng.toFixed(5)}` : '',
    `key=${GOOGLE_MAPS_KEY}`,
  ].filter(Boolean);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.join('&')}`;
}

function openDirections(zone) {
  const link = String(zone.map_link || '').trim();
  const dest = zone.lat && zone.lng ? `${zone.lat},${zone.lng}` : encodeURIComponent(`${zone.name} ${zone.city || ''}`);
  const fallback = `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  Linking.openURL(link.startsWith('http') ? link : fallback).catch(() => Linking.openURL(fallback).catch(() => {}));
}

export default function LocationScreen({ onBack, onSelectZone, selectedZone }) {
  const compact = useCompact();
  const [zones, setZones] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [city, setCity] = useState(selectedZone?.city || 'All');
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(null);
  const [address, setAddress] = useState('');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [mapFailed, setMapFailed] = useState(false);

  const load = useCallback(async (forceRefresh = false) => {
    setError('');
    try {
      setZones(await fetchZones({ forceRefresh }));
      setStatus('ready');
    } catch (err) {
      setError(err?.message || 'Could not load zones.');
      setStatus('error');
    }
  }, []);

  const locate = useCallback(async () => {
    setLocating(true);
    setLocError('');
    try {
      const coords = await getDeviceLocation();
      setUser(coords);
      setAddress(await reverseGeocode(coords.lat, coords.lng));
      return coords;
    } catch (err) {
      setLocError(err?.code === 'PERMISSION_DENIED' ? err.message : 'Could not detect your location.');
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    load(true);
    locate();
  }, [load, locate]);

  const withDistance = useCallback(
    (from) =>
      zones
        .map((z) => ({ zone: z, km: from ? distanceKm(from.lat, from.lng, z.lat, z.lng) : null }))
        .sort((a, b) => {
          if (a.km != null && b.km != null) return a.km - b.km;
          if (a.km != null) return -1;
          if (b.km != null) return 1;
          return (b.zone.available_vehicles || 0) - (a.zone.available_vehicles || 0) || a.zone.name.localeCompare(b.zone.name);
        }),
    [zones]
  );

  const sorted = useMemo(() => withDistance(user), [withDistance, user]);
  const cities = useMemo(() => ['All', ...new Set(zones.map((z) => z.city).filter(Boolean))], [zones]);
  const activeCity = cities.includes(city) ? city : 'All';
  const q = query.trim().toLowerCase();
  const visible = sorted.filter(({ zone }) => {
    if (q) return `${zone.name} ${zone.city} ${zone.locality} ${zone.address}`.toLowerCase().includes(q);
    return activeCity === 'All' || zone.city === activeCity;
  });
  const nearestId = user && sorted[0]?.km != null ? sorted[0].zone.id : null;
  const mapUrl = useMemo(() => staticMapUrl(visible.map((v) => v.zone), user), [visible, user]);

  const choose = (zone) => (onSelectZone ? onSelectZone(zone) : onBack?.());

  const chooseNearest = async () => {
    const coords = user || (await locate());
    if (!coords) return;
    const list = withDistance(coords).filter((v) => v.km != null);
    const pick = list.find((v) => v.zone.available_vehicles > 0) || list[0];
    if (pick) choose(pick.zone);
  };

  const refresh = async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      hero={
        <Hero title="Choose your zone" subtitle="Pick where you want to ride" onBack={onBack}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search zones or cities"
              placeholderTextColor={colors.textSubtle}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {query ? (
              <Pressable hitSlop={8} onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={colors.textSubtle} />
              </Pressable>
            ) : null}
          </View>
        </Hero>
      }
    >
      <Card style={styles.current}>
        <View style={styles.currentIcon}>
          <Ionicons name="locate" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={typography.bodyStrong}>Current location</Text>
          <Text style={typography.small} numberOfLines={2}>
            {locating ? 'Detecting your location…' : locError || address || (user ? 'Location detected' : 'Not available')}
          </Text>
        </View>
        <Pressable onPress={chooseNearest} disabled={locating || !zones.length} style={styles.nearestBtn}>
          <Text style={styles.nearestText}>{locError ? 'Retry' : 'Nearest'}</Text>
        </Pressable>
      </Card>

      {status === 'loading' ? <Loading label="Loading zones…" /> : null}
      {status === 'error' ? (
        <StateView
          tone="error"
          icon="cloud-offline-outline"
          title="Couldn't load zones"
          message={error}
          action="Try again"
          onAction={() => { setStatus('loading'); load(true); }}
        />
      ) : null}

      {status === 'ready' ? (
        <>
          {cities.length > 2 && !q ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={{ gap: spacing.sm }}>
              {cities.map((c) => <Chip key={c} label={c} active={activeCity === c} onPress={() => setCity(c)} />)}
            </ScrollView>
          ) : null}

          {mapUrl && !mapFailed && !compact ? (
            <Image source={{ uri: mapUrl }} style={styles.map} contentFit="cover" onError={() => setMapFailed(true)} />
          ) : null}

          <SectionTitle title={`${visible.length} ${visible.length === 1 ? 'zone' : 'zones'}`} />

          {visible.map(({ zone, km }) => {
            const selected = selectedZone && (selectedZone.id === zone.id || sameZone(selectedZone.name, zone.name));
            const img = zone.imageUrl ? resolveMediaUrl(zone.imageUrl) : null;
            const count = zone.available_vehicles;
            const hours = zone.hours ? parseOperatingHours(zone).label : '';
            return (
              <Pressable key={zone.id} onPress={() => choose(zone)} style={({ pressed }) => [styles.zone, selected && styles.zoneSelected, pressed && { opacity: 0.85 }]}>
                <View style={styles.zoneTop}>
                  {img ? (
                    <Image source={{ uri: img }} style={styles.zoneImg} contentFit="cover" />
                  ) : (
                    <View style={[styles.zoneImg, styles.zoneIcon]}>
                      <Ionicons name="storefront-outline" size={22} color={colors.accent} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.row}>
                      <Text style={[typography.h3, { flex: 1 }]} numberOfLines={1}>{zone.name}</Text>
                      {km != null ? <Text style={styles.dist}>{formatDistance(km)}</Text> : null}
                    </View>
                    <View style={[styles.row, { flexWrap: 'wrap' }]}>
                      {count != null ? (
                        <View style={[styles.badge, { backgroundColor: count > 0 ? colors.successBg : colors.surfaceAlt }]}>
                          <Text style={[styles.badgeText, { color: count > 0 ? colors.successStrong : colors.textMuted }]}>
                            {count} {count === 1 ? 'EV' : 'EVs'} available
                          </Text>
                        </View>
                      ) : null}
                      {zone.id === nearestId ? (
                        <View style={[styles.badge, { backgroundColor: colors.tintStrong }]}>
                          <Text style={[styles.badgeText, { color: colors.accent }]}>Nearest</Text>
                        </View>
                      ) : null}
                      {selected ? (
                        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                          <Text style={[styles.badgeText, { color: colors.white }]}>Selected</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
                <Text style={typography.small} numberOfLines={2}>{zone.address}</Text>
                <View style={styles.zoneFoot}>
                  <View style={{ flex: 1, gap: 2 }}>
                    {hours ? (
                      <View style={styles.row}>
                        <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                        <Text style={typography.caption}>{hours}</Text>
                      </View>
                    ) : null}
                    {zone.phone ? (
                      <Pressable style={styles.row} hitSlop={6} onPress={() => Linking.openURL(`tel:${zone.phone.replace(/\s/g, '')}`).catch(() => {})}>
                        <Ionicons name="call-outline" size={13} color={colors.textMuted} />
                        <Text style={typography.caption}>{zone.phone}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Pressable accessibilityLabel={`Directions to ${zone.name}`} hitSlop={8} onPress={() => openDirections(zone)} style={styles.navBtn}>
                    <Ionicons name="navigate-outline" size={16} color={colors.accent} />
                  </Pressable>
                </View>
              </Pressable>
            );
          })}

          {!visible.length ? (
            <StateView icon="location-outline" title="No zones found" message={q ? 'Try a different search.' : 'There are no zones available here yet.'} />
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radii.lg, paddingHorizontal: spacing.md, height: 46 },
  searchInput: { flex: 1, fontSize: 14, color: colors.text, fontFamily: fonts.medium },
  current: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  currentIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  nearestBtn: { backgroundColor: colors.primary, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  nearestText: { color: colors.white, fontFamily: fonts.bold, fontSize: 12 },
  chips: { flexGrow: 0 },
  map: { height: 150, borderRadius: radii.xl, backgroundColor: colors.surfaceAlt },
  zone: { backgroundColor: colors.surface, borderRadius: radii.xl, padding: spacing.lg, gap: spacing.md, borderWidth: 1.5, borderColor: colors.borderSoft, ...shadows.card },
  zoneSelected: { borderColor: colors.violet },
  zoneTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  zoneImg: { width: 52, height: 52, borderRadius: radii.md, backgroundColor: colors.tint },
  zoneIcon: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dist: { fontFamily: fonts.bold, fontSize: 12, color: colors.accent },
  badge: { borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.bold, fontSize: 11 },
  zoneFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderSoft, paddingTop: spacing.md },
  navBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
});
