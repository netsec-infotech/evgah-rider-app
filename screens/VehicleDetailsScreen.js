import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Footer, Hero, Notice, Screen, useCompact } from '../components/ui';
import { VehicleImage } from '../components/VehicleCard';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, gradients, radii, spacing, typography } from '../theme';
import { resolveMediaUrl } from '../services/api';
import { fetchZoneModels, packagePriceLabel, withPackage } from '../services/fleet';
import { modelKey } from '../utils/zones';
import { alignTripWithPlan, formatDateTime } from '../utils/booking';
import { drivingDistanceKm, getDeviceLocation, placeLocation, reverseGeocode, searchPlaces } from '../utils/maps';

const DELIVERY_RATE_PER_KM = 30;

function asList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try { return JSON.parse(value); } catch (_) { return []; }
  }
  return [];
}

export default function VehicleDetailsScreen({ vehicle, trip, selectedZone, onBack, onBook }) {
  const compact = useCompact();
  const [model, setModel] = useState(vehicle?.rawModel || {});
  const [card, setCard] = useState(vehicle || {});
  const [flexi, setFlexi] = useState(Boolean(vehicle?.flexiEnabled || trip?.flexiEnabled));
  const [pickup, setPickup] = useState(null);
  const [drop, setDrop] = useState(null);
  const [sameDrop, setSameDrop] = useState(true);
  const [picking, setPicking] = useState(null);
  const [galleryWidth, setGalleryWidth] = useState(0);

  const zone = selectedZone || trip?.pickupZone || null;
  const zoneName = zone?.zoneName || zone?.name || trip?.pickupName || vehicle?.zone || '';

  useEffect(() => {
    let alive = true;
    fetchZoneModels(vehicle?.zone || zoneName)
      .then((models) => {
        const hit = models.find((m) => (vehicle?.modelId != null && String(m.id) === String(vehicle.modelId)) || modelKey(m.name) === modelKey(vehicle?.name));
        if (alive && hit) setModel(hit);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [vehicle?.modelId, vehicle?.name, vehicle?.zone, zoneName]);

  const gallery = useMemo(() => {
    const urls = [model.main_image, ...asList(model.gallery_images)]
      .filter((u) => typeof u === 'string' && u.trim())
      .map(resolveMediaUrl)
      .filter(Boolean);
    return [...new Set(urls)].map((uri) => ({ uri }));
  }, [model]);

  const specs = [
    ['battery-charging-outline', 'Range', model.range || card.range],
    ['speedometer-outline', 'Top speed', model.top_speed || card.speed],
    ['flash-outline', 'Battery', model.battery_capacity || card.battery],
    ['cog-outline', 'Motor', model.motor_power || card.motor],
    ['time-outline', 'Charging', model.charging_time || card.charge],
    ['barbell-outline', 'Load capacity', model.load_capacity || card.load],
  ].filter(([, , v]) => v != null && String(v).trim());

  const features = asList(model.features)
    .map((f) => (typeof f === 'string' ? f : f?.title || f?.name || f?.label))
    .filter(Boolean);
  const about = model.description || card.about;
  const packages = card.packages || [];
  const canDeliver = Boolean(zone?.lat && zone?.lng);

  const chooseAddress = async (place) => {
    const target = picking;
    setPicking(null);
    const km = await drivingDistanceKm(zone, place);
    const entry = { ...place, km, charge: Math.round(km * DELIVERY_RATE_PER_KM) };
    if (target === 'drop') setDrop(entry);
    else setPickup(entry);
  };

  const book = () => {
    const pricing = {
      price: card.price,
      priceNum: card.priceNum,
      packagePrice: card.packagePrice,
      packageDuration: card.packageDuration,
      packageName: card.packageName,
      deposit: card.deposit,
      selectedPackage: card.selectedPackage,
      isHourly: card.isHourly,
    };
    if (!flexi || !canDeliver) {
      onBook?.({ ...pricing, flexiEnabled: false, flexiPickupAddress: '', flexiDropAddress: '', totalDeliveryCharge: 0, totalDeliveryKm: 0 });
      return;
    }
    if (!pickup) return setPicking('pickup');
    const back = sameDrop ? pickup : drop;
    if (!back) return setPicking('drop');
    onBook?.({
      ...pricing,
      flexiEnabled: true,
      flexiPickupAddress: pickup.address,
      flexiDropAddress: back.address,
      pickupKm: pickup.km,
      dropKm: back.km,
      totalDeliveryKm: pickup.km + back.km,
      pickupDeliveryCharge: pickup.charge,
      dropDeliveryCharge: back.charge,
      totalDeliveryCharge: pickup.charge + back.charge,
    });
  };

  const bookable = card.hasPrice !== false && Number(card.packagePrice ?? card.priceNum) > 0;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        hero={<Hero title={card.name || 'Vehicle'} subtitle={model.tagline || card.edition || card.tag} onBack={onBack} />}
        footer={
          <Footer style={styles.footer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.price} numberOfLines={1}>{card.price || 'Price unavailable'}</Text>
              {card.deposit ? <Text style={typography.caption}>+ ₹{card.deposit} refundable deposit</Text> : null}
            </View>
            <Button title="Book now" icon="arrow-forward" onPress={book} disabled={!bookable} style={{ minWidth: 150 }} />
          </Footer>
        }
      >
        <LinearGradient colors={gradients.soft} style={[styles.stage, { height: compact ? 180 : 230 }]} onLayout={(e) => setGalleryWidth(e.nativeEvent.layout.width)}>
          {gallery.length > 1 && galleryWidth ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {gallery.map((g) => (
                <View key={g.uri} style={{ width: galleryWidth, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
                  <VehicleImage vehicle={card} source={g} style={styles.image} />
                </View>
              ))}
            </ScrollView>
          ) : (
            <VehicleImage vehicle={card} source={gallery[0]} style={styles.image} />
          )}
        </LinearGradient>

        {!bookable ? <Notice tone="warning" text="Pricing for this model isn't set up in this zone yet, so it can't be booked online." /> : null}

        {zoneName || trip?.pickupAt ? (
          <Card style={{ gap: spacing.sm }}>
            {zoneName ? <Info icon="location-outline" label="Pickup zone" value={zoneName} /> : null}
            {trip?.pickupAt ? <Info icon="calendar-outline" label="Start" value={formatDateTime(trip.pickupAt)} /> : null}
            {trip?.dropAt ? <Info icon="time-outline" label="End" value={formatDateTime(alignTripWithPlan(trip, card).dropAt)} /> : null}
          </Card>
        ) : null}

        {packages.length > 1 ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={typography.h3}>Plan</Text>
            <View style={styles.wrap}>
              {packages.map((p) => (
                <Chip key={p.id} label={`${p.name} · ${packagePriceLabel(p)}`} active={card.selectedPackage?.id === p.id} onPress={() => setCard(withPackage(card, p))} />
              ))}
            </View>
          </View>
        ) : null}

        {specs.length ? (
          <View style={styles.specs}>
            {specs.map(([icon, label, value]) => (
              <View key={label} style={styles.spec}>
                <Ionicons name={icon} size={18} color={colors.accent} />
                <Text style={typography.caption}>{label}</Text>
                <Text style={typography.bodyStrong} numberOfLines={2}>{String(value)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {about ? (
          <Card style={{ gap: spacing.sm }}>
            <Text style={typography.h3}>About</Text>
            <Text style={typography.body}>{about}</Text>
          </Card>
        ) : null}

        {features.length ? (
          <Card style={{ gap: spacing.sm }}>
            <Text style={typography.h3}>Features</Text>
            {features.slice(0, 8).map((f, i) => (
              <View key={i} style={styles.feature}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={[typography.body, { flex: 1 }]}>{f}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {canDeliver ? (
          <Card style={{ gap: spacing.md }}>
            <View style={styles.feature}>
              <View style={{ flex: 1 }}>
                <Text style={typography.bodyStrong}>Delivery & pickup</Text>
                <Text style={typography.small}>₹{DELIVERY_RATE_PER_KM} per km from the zone</Text>
              </View>
              <Switch value={flexi} onValueChange={setFlexi} trackColor={{ true: colors.violet, false: colors.borderStrong }} thumbColor={colors.white} />
            </View>
            {flexi ? (
              <>
                <AddressRow label="DELIVER TO" entry={pickup} onPress={() => setPicking('pickup')} />
                <Pressable style={styles.feature} onPress={() => setSameDrop((v) => !v)}>
                  <Ionicons name={sameDrop ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
                  <Text style={typography.small}>Pick up from the same address</Text>
                </Pressable>
                {!sameDrop ? <AddressRow label="PICK UP FROM" entry={drop} onPress={() => setPicking('drop')} /> : null}
              </>
            ) : null}
          </Card>
        ) : null}
      </Screen>

      <AddressPicker visible={Boolean(picking)} onClose={() => setPicking(null)} onPick={chooseAddress} />
    </View>
  );
}

function Info({ icon, label, value }) {
  return (
    <View style={styles.feature}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <Text style={[typography.small, { width: 84 }]}>{label}</Text>
      <Text style={[typography.bodyStrong, { flex: 1, textAlign: 'right' }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function AddressRow({ label, entry, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.address}>
      <View style={{ flex: 1 }}>
        <Text style={typography.label}>{label}</Text>
        <Text style={typography.bodyStrong} numberOfLines={2}>{entry?.address || 'Choose address'}</Text>
        {entry ? <Text style={typography.caption}>{entry.km} km · ₹{entry.charge}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
    </Pressable>
  );
}

function AddressPicker({ visible, onClose, onPick }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) { setQuery(''); setResults([]); setError(''); }
  }, [visible]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setResults([]); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      searchPlaces(q)
        .then((r) => alive && (setResults(r), setError('')))
        .catch((e) => alive && setError(e.message));
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await onPick(await fn());
    } catch (e) {
      setError(e?.message || 'Could not use that address.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Hero title="Choose address" onBack={onClose}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search for an address" placeholderTextColor={colors.textSubtle} style={styles.searchInput} autoFocus />
            {busy ? <ActivityIndicator color={colors.violet} /> : null}
          </View>
        </Hero>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: insets.bottom + 24 }}>
          {error ? <Notice tone="error" text={error} /> : null}
          <Pressable
            disabled={busy}
            style={styles.result}
            onPress={() => run(async () => {
              const c = await getDeviceLocation();
              const address = await reverseGeocode(c.lat, c.lng);
              if (!address) throw new Error('Could not find an address for your location.');
              return { ...c, address };
            })}
          >
            <Ionicons name="locate" size={18} color={colors.accent} />
            <Text style={typography.bodyStrong}>Use my current location</Text>
          </Pressable>
          {results.map((r) => (
            <Pressable
              key={r.place_id}
              disabled={busy}
              style={styles.result}
              onPress={() => run(async () => {
                const p = await placeLocation(r.place_id);
                return { ...p, address: p.address || r.description };
              })}
            >
              <Ionicons name="location-outline" size={18} color={colors.textMuted} />
              <Text style={[typography.body, { flex: 1 }]}>{r.description}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: radii.xxl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.tintBorder },
  image: { width: '80%', height: '86%' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  price: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.primary },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  specs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  spec: { flexBasis: '31%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.borderSoft, padding: spacing.md, gap: 4 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  address: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: spacing.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radii.lg, paddingHorizontal: spacing.md, height: 46 },
  searchInput: { flex: 1, fontSize: 14, color: colors.text },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.borderSoft },
});
