import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppSlider, { useAppSliders } from '../components/AppSlider';
import BookingCalendar, { initialBooking } from '../components/BookingCalendar';
import VehicleCard from '../components/VehicleCard';
import useFleet from '../components/useFleet';
import { Button, Card, IconButton, Loading, Screen, SectionTitle, StateView, TabBar, useCompact } from '../components/ui';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, spacing, typography } from '../theme';
import { apiGet, getStoredRider, last10 } from '../services/api';
import { fetchZones } from '../services/fleet';
import { buildTrip, formatDay, formatTime } from '../utils/booking';
import { sliderTarget } from '../utils/sliders';

// Home remounts on every tab switch, so the chosen booking window is kept for the session.
let remembered = null;

const STEPS = [
  { icon: 'location-outline', title: 'Pick a zone', text: 'Choose the Evegah hub nearest to you.' },
  { icon: 'calendar-outline', title: 'Select a plan', text: 'Book by the hour, day, week or month.' },
  { icon: 'flash-outline', title: 'Ride electric', text: 'Scan the QR code and start your ride.' },
];

export default function HomeScreen({
  selectedZone,
  calendarTriggerTick,
  focused = true,
  onSelectZone,
  onOpenLocation,
  onOpenMyRide,
  onOpenScan,
  onOpenProfile,
  onOpenWallet,
  onOpenVehicle,
  onOpenRent,
  onOpenVehicleList,
  onSearchVehicles,
  onOpenNotifications,
  onOpenHelp,
  onLogin,
  hasUnread,
}) {
  const insets = useSafeAreaInsets();
  const compact = useCompact();
  const slider = useAppSliders('home', focused);
  const [zonesState, setZonesState] = useState({ status: 'loading', error: '' });
  const [booking, setBooking] = useState(() => (remembered && remembered.zoneId === selectedZone?.id ? remembered.booking : null));
  const [confirmed, setConfirmed] = useState(() => Boolean(remembered && remembered.zoneId === selectedZone?.id && remembered.confirmed));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [flexi, setFlexi] = useState(false);
  const [activeRide, setActiveRide] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const seenTick = useRef(calendarTriggerTick);
  const fleet = useFleet(selectedZone);

  const loadZones = useCallback(async (forceRefresh = false) => {
    setZonesState((s) => ({ ...s, status: 'loading' }));
    try {
      const zones = await fetchZones({ forceRefresh });
      setZonesState({ status: 'ready', error: '' });
      if (!selectedZone && zones.length) {
        const best = [...zones].sort((a, b) => (b.available_vehicles || 0) - (a.available_vehicles || 0))[0];
        onSelectZone?.(best);
      }
    } catch (err) {
      setZonesState({ status: 'error', error: err?.message || 'Could not load zones.' });
    }
  }, [selectedZone, onSelectZone]);

  useEffect(() => {
    if (!selectedZone) loadZones();
  }, []);

  useEffect(() => {
    if (!selectedZone) return;
    if (remembered?.zoneId === selectedZone.id && remembered.booking.pickupAt > Date.now() - 5 * 60000) {
      setBooking(remembered.booking);
      setConfirmed(remembered.confirmed);
      return;
    }
    const next = initialBooking(selectedZone);
    remembered = { zoneId: selectedZone.id, booking: next, confirmed: false };
    setBooking(next);
    setConfirmed(false);
  }, [selectedZone?.id]);

  useEffect(() => {
    if (calendarTriggerTick === seenTick.current) return undefined;
    seenTick.current = calendarTriggerTick;
    if (!selectedZone) return undefined;
    const t = setTimeout(() => setCalendarOpen(true), 350);
    return () => clearTimeout(t);
  }, [calendarTriggerTick]);

  const checkActive = useCallback(async () => {
    const stored = await getStoredRider();
    const mobile = last10(stored?.mobile || stored?.phone);
    if (!mobile) return;
    try {
      const res = await apiGet(`/reservations/active-ride?mobile=${mobile}`);
      setActiveRide(res?.has_active_ride && res?.data ? res.data : null);
    } catch (_) {}
  }, []);

  useEffect(() => {
    checkActive();
    const t = setInterval(checkActive, 15000);
    return () => clearInterval(t);
  }, [checkActive]);

  const guard = (fn) => {
    if (!activeRide) return fn();
    Alert.alert('Active ride in progress', 'Please complete your current ride before booking another EV.', [
      { text: 'View ride', onPress: onOpenMyRide },
      { text: 'Dismiss', style: 'cancel' },
    ]);
  };

  const trip = () => buildTrip(selectedZone, { ...booking, flexiEnabled: flexi });

  const search = () => guard(() => {
    if (!selectedZone) return onOpenLocation?.();
    if (!confirmed || !booking) return setCalendarOpen(true);
    if (onSearchVehicles) onSearchVehicles(trip());
    else onOpenVehicleList?.();
  });

  const openVehicle = (v) => guard(() => onOpenVehicle?.(v, booking ? trip() : null));

  const onCta = (slide) => {
    switch (sliderTarget(slide.ctaLink)) {
      case 'rent': return guard(() => onOpenRent?.());
      case 'vehicles': return guard(() => onOpenVehicleList?.(booking ? trip() : null));
      case 'map': return onOpenLocation?.();
      case 'wallet': return onOpenWallet?.();
      case 'help': return onOpenHelp?.();
      case 'home': return undefined;
      default: return guard(() => onOpenRent?.());
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([slider.refresh(), loadZones(true), fleet.reload(), checkActive()]);
    setRefreshing(false);
  };

  const zoneLabel = selectedZone ? selectedZone.shortName || selectedZone.name : 'Select zone';

  return (
    <View style={{ flex: 1 }}>
      <Screen
        withTabBar
        refreshing={refreshing}
        onRefresh={refresh}
        hero={
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
            <Pressable onPress={onOpenLocation} style={styles.zonePick} accessibilityRole="button">
              <View style={styles.pin}>
                <Ionicons name="location" size={18} color={colors.lime} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>YOUR ZONE</Text>
                <View style={styles.row}>
                  <Text style={styles.zoneName} numberOfLines={1}>{zoneLabel}</Text>
                  <Ionicons name="chevron-down" size={16} color={colors.white} />
                </View>
              </View>
            </Pressable>
            <IconButton icon="notifications-outline" label="Notifications" onPress={onOpenNotifications}>
              {hasUnread ? <View style={styles.dot} /> : null}
            </IconButton>
          </LinearGradient>
        }
      >
        {activeRide ? (
          <Pressable onPress={onOpenMyRide} style={styles.active}>
            <View style={styles.activeDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>Ride in progress</Text>
              <Text style={styles.activeSub} numberOfLines={1}>
                {[activeRide.vehicle_model || activeRide.evegah_model_name, activeRide.vehicle_number || activeRide.registration_number].filter(Boolean).join(' · ') || 'Tap to view'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.successStrong} />
          </Pressable>
        ) : null}

        <AppSlider slider={slider} screen="home" onCta={onCta} maxHeight={compact ? 240 : 300} style={styles.slider} />

        <Card style={{ gap: spacing.md }}>
          <Text style={typography.h2}>Book your ride</Text>
          {!selectedZone && zonesState.status === 'error' ? (
            <StateView tone="error" icon="cloud-offline-outline" title="Couldn't load zones" message={zonesState.error} action="Try again" onAction={() => loadZones(true)} />
          ) : (
            <>
              <Pressable onPress={onOpenLocation} style={styles.field}>
                <Ionicons name="location-outline" size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={typography.label}>PICKUP ZONE</Text>
                  <Text style={typography.bodyStrong} numberOfLines={1}>
                    {selectedZone?.fullLabel || selectedZone?.name || (zonesState.status === 'loading' ? 'Loading zones…' : 'Select a zone')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
              </Pressable>
              <View style={styles.dates}>
                <DateBox label="START" value={booking?.pickupAt} onPress={() => (selectedZone ? setCalendarOpen(true) : onOpenLocation?.())} />
                <DateBox label="END" value={booking?.dropAt} onPress={() => (selectedZone ? setCalendarOpen(true) : onOpenLocation?.())} />
              </View>
              <Pressable onPress={() => setFlexi((v) => !v)} style={styles.row} accessibilityRole="checkbox" accessibilityState={{ checked: flexi }}>
                <View style={[styles.check, flexi && styles.checkOn]}>{flexi ? <Ionicons name="checkmark" size={13} color={colors.white} /> : null}</View>
                <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>Deliver and pick up from my address</Text>
              </Pressable>
              <Button
                title={!selectedZone ? 'Choose a zone' : confirmed ? 'Find EVs' : 'Choose date & time'}
                icon="arrow-forward"
                onPress={search}
              />
            </>
          )}
        </Card>

        {selectedZone ? (
          <View style={{ gap: spacing.md }}>
            <SectionTitle title="Available now" action={fleet.vehicles.length ? 'View all' : undefined} onAction={() => guard(() => onOpenVehicleList?.(booking ? trip() : null))} />
            {fleet.status === 'loading' ? <Loading /> : null}
            {fleet.status === 'auth' ? (
              <Card><StateView icon="lock-closed-outline" title="See live availability" message="Sign in to browse the EVs ready in this zone." action="Sign in" onAction={onLogin} /></Card>
            ) : null}
            {fleet.status === 'error' ? (
              <Card><StateView tone="error" icon="cloud-offline-outline" title="Couldn't load vehicles" message={fleet.error} action="Try again" onAction={fleet.reload} /></Card>
            ) : null}
            {fleet.status === 'ready' && !fleet.vehicles.length ? (
              <Card><StateView icon="bicycle-outline" title="No EVs available right now" message="Try another nearby zone." action="Change zone" onAction={onOpenLocation} /></Card>
            ) : null}
            {fleet.vehicles.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: 4 }}>
                {fleet.vehicles.map((v) => <VehicleCard key={v.id} vehicle={v} compact onPress={() => openVehicle(v)} />)}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        <Card style={{ gap: spacing.md }}>
          <Text style={typography.h3}>How Evegah works</Text>
          {STEPS.map((s) => (
            <View key={s.title} style={[styles.row, { gap: spacing.md }]}>
              <View style={styles.stepIcon}><Ionicons name={s.icon} size={18} color={colors.accent} /></View>
              <View style={{ flex: 1 }}>
                <Text style={typography.bodyStrong}>{s.title}</Text>
                <Text style={typography.small}>{s.text}</Text>
              </View>
            </View>
          ))}
        </Card>

        <Text style={styles.credit}>App designed by @netsecinfotech</Text>
      </Screen>

      {selectedZone ? (
        <BookingCalendar
          visible={calendarOpen}
          zone={selectedZone}
          value={booking}
          onClose={() => setCalendarOpen(false)}
          onChangeZone={() => { setCalendarOpen(false); setTimeout(() => onOpenLocation?.(), 300); }}
          onConfirm={(next) => {
            remembered = { zoneId: selectedZone.id, booking: next, confirmed: true };
            setBooking(next);
            setConfirmed(true);
          }}
        />
      ) : null}

      <TabBar active="home" handlers={{ rides: onOpenMyRide, scan: onOpenScan, wallet: onOpenWallet, profile: onOpenProfile }} />
    </View>
  );
}

function DateBox({ label, value, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.field, { flex: 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={typography.label}>{label}</Text>
        <Text style={typography.bodyStrong} numberOfLines={1}>{value ? formatDay(value) : 'Select'}</Text>
        {value ? <Text style={typography.caption}>{formatTime(value)}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.md, borderBottomLeftRadius: radii.hero, borderBottomRightRadius: radii.hero },
  zonePick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pin: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.onPrimarySoft },
  zoneName: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.white, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime },
  active: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successBorder, borderRadius: radii.lg, padding: spacing.md },
  activeDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.successBright },
  activeTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.successStrong },
  activeSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.success },
  slider: { borderRadius: radii.xxl },
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: spacing.md },
  dates: { flexDirection: 'row', gap: spacing.sm },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  credit: { ...typography.caption, textAlign: 'center', color: colors.textSubtle },
});
