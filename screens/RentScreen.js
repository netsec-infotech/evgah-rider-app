import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LocationScreen from './LocationScreen';
import AppSlider, { useAppSliders } from '../components/AppSlider';
import BookingCalendar, { initialBooking } from '../components/BookingCalendar';
import { Button, Card, Footer, Hero, Loading, Screen, StateView, useCompact } from '../components/ui';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { fetchZones } from '../services/fleet';
import { bookingOptions, buildTrip, dropFor, formatDay, formatTime } from '../utils/booking';
import { findZone, zonePackages } from '../utils/zones';
import { sliderTarget } from '../utils/sliders';

export default function RentScreen({ selectedZone, focused = true, onBack, onContinue, onSelectZone, onNavigate }) {
  const compact = useCompact();
  const [zone, setZone] = useState(selectedZone || null);
  const [dropZone, setDropZone] = useState(null);
  const [booking, setBooking] = useState(() => (selectedZone ? initialBooking(selectedZone) : null));
  const [flexi, setFlexi] = useState(false);
  const [picker, setPicker] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [status, setStatus] = useState(selectedZone ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const slider = useAppSliders('rent', focused && !picker && !calendarOpen);

  const chooseZone = (next) => {
    setZone(next);
    setBooking(initialBooking(next));
    setDropZone(null);
    onSelectZone?.(next);
  };

  const load = useCallback(async (forceRefresh = false) => {
    try {
      const zones = await fetchZones({ forceRefresh });
      setStatus('ready');
      setZone((cur) => {
        const match = cur ? findZone(zones, cur) : [...zones].sort((a, b) => (b.available_vehicles || 0) - (a.available_vehicles || 0))[0];
        return match || cur;
      });
    } catch (err) {
      setError(err?.message || 'Could not load zones.');
      setStatus('error');
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (zone && !booking) setBooking(initialBooking(zone));
  }, [zone, booking]);

  const options = useMemo(() => (zone ? bookingOptions(zone) : []), [zone]);
  const packages = useMemo(() => (zone ? zonePackages(zone) : []), [zone]);
  const fromPrice = (o) => {
    const prices = packages.filter((p) => p.duration === o.days && p.price > 0).map((p) => p.price);
    return prices.length ? Math.min(...prices) : null;
  };

  const proceed = () => {
    if (!zone || !booking) return setPicker('pickup');
    const trip = buildTrip(zone, { ...booking, flexiEnabled: flexi });
    if (dropZone) {
      trip.dropZone = dropZone;
      trip.dropName = dropZone.zoneName || dropZone.name;
    }
    trip.durationDays = trip.packageDays;
    trip.deliveryAnywhere = flexi;
    onSelectZone?.(zone);
    onContinue?.(trip);
  };

  const onCta = (slide) => {
    const target = sliderTarget(slide.ctaLink);
    if (target === 'vehicles') return proceed();
    if (target === 'map') return setPicker('pickup');
    if (target === 'rent') return zone ? setCalendarOpen(true) : setPicker('pickup');
    if (target === 'home') return onNavigate ? onNavigate('home') : onBack?.();
    onNavigate?.(target);
  };

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([slider.refresh(), load(true)]);
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen
        refreshing={refreshing}
        onRefresh={refresh}
        hero={<Hero title="Rent an EV" subtitle="Plan your ride" onBack={onBack} />}
        footer={<Footer><Button title="See available EVs" icon="arrow-forward" onPress={proceed} disabled={!zone || !booking} /></Footer>}
      >
        <AppSlider slider={slider} screen="rent" onCta={onCta} maxHeight={compact ? 230 : 290} style={{ borderRadius: radii.xxl }} />

        {!zone && status === 'loading' ? <Loading label="Loading zones…" /> : null}
        {!zone && status === 'error' ? (
          <StateView tone="error" icon="cloud-offline-outline" title="Couldn't load zones" message={error} action="Try again" onAction={() => { setStatus('loading'); load(true); }} />
        ) : null}

        {zone && booking ? (
          <>
            <Card style={{ gap: spacing.md }}>
              <Text style={typography.h3}>Zone</Text>
              <Row icon="location-outline" label="PICKUP" value={zone.fullLabel || zone.name} onPress={() => setPicker('pickup')} />
              <Row icon="flag-outline" label="RETURN" value={(dropZone || zone).fullLabel || (dropZone || zone).name} onPress={() => setPicker('drop')} />
            </Card>

            <Card style={{ gap: spacing.md }}>
              <Text style={typography.h3}>Plan</Text>
              <View style={styles.plans}>
                {options.map((o) => {
                  const on = booking.option?.id === o.id;
                  const price = o.days ? fromPrice(o) : null;
                  return (
                    <Pressable key={o.id} onPress={() => setBooking({ ...booking, option: o, dropAt: dropFor(booking.pickupAt, o) })} style={[styles.plan, on && styles.planOn]}>
                      <Text style={[styles.planLabel, on && { color: colors.white }]} numberOfLines={1}>{o.label}</Text>
                      <Text style={[styles.planSub, on && { color: colors.onPrimarySoft }]}>{o.sub}</Text>
                      {price ? <Text style={[styles.planPrice, on && { color: colors.lime }]}>from ₹{price}</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            <Card style={{ gap: spacing.md }}>
              <Text style={typography.h3}>Schedule</Text>
              <Row icon="calendar-outline" label="START" value={`${formatDay(booking.pickupAt)} · ${formatTime(booking.pickupAt)}`} onPress={() => setCalendarOpen(true)} />
              <Row icon="time-outline" label="END" value={`${formatDay(booking.dropAt)} · ${formatTime(booking.dropAt)}`} onPress={() => setCalendarOpen(true)} />
            </Card>

            <Card style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={typography.bodyStrong}>Delivery anywhere</Text>
                <Text style={typography.small}>Get the EV delivered to and picked up from your address.</Text>
              </View>
              <Switch value={flexi} onValueChange={setFlexi} trackColor={{ true: colors.violet, false: colors.borderStrong }} thumbColor={colors.white} />
            </Card>
          </>
        ) : null}
      </Screen>

      <Modal visible={Boolean(picker)} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => setPicker(null)}>
        {picker ? (
          <LocationScreen
            selectedZone={picker === 'drop' ? dropZone || zone : zone}
            onBack={() => setPicker(null)}
            onSelectZone={(z) => {
              if (picker === 'drop') setDropZone(z.id === zone?.id ? null : z);
              else chooseZone(z);
              setPicker(null);
            }}
          />
        ) : null}
      </Modal>

      {zone ? (
        <BookingCalendar visible={calendarOpen} zone={zone} value={booking} onClose={() => setCalendarOpen(false)} onConfirm={setBooking} />
      ) : null}
    </View>
  );
}

function Row({ icon, label, value, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={typography.label}>{label}</Text>
        <Text style={typography.bodyStrong} numberOfLines={1}>{value}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: spacing.md },
  plans: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  plan: { flexGrow: 1, flexBasis: '30%', padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  planOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  planLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  planSub: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  planPrice: { fontFamily: fonts.bold, fontSize: 11, color: colors.accent, marginTop: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
