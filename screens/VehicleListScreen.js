import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Chip, Hero, Loading, Screen, SectionTitle, StateView } from '../components/ui';
import VehicleCard from '../components/VehicleCard';
import useFleet from '../components/useFleet';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing } from '../theme';
import { matchTripPackage } from '../services/fleet';
import { canonicalZoneName } from '../utils/zones';
import { formatDateTime } from '../utils/booking';

const SORTS = [
  { id: 'default', label: 'All' },
  { id: 'price_asc', label: 'Lowest price' },
  { id: 'price_desc', label: 'Highest price' },
  { id: 'available', label: 'Most available' },
];

export default function VehicleListScreen({ trip, selectedZone, onBack, onOpenLocation, onSelectVehicle, onLogin }) {
  const target = selectedZone || trip?.pickupZone || trip?.pickupName || null;
  const fleet = useFleet(target);
  const [sort, setSort] = useState('default');
  const [refreshing, setRefreshing] = useState(false);
  const zoneName = canonicalZoneName(fleet.zone || target);

  const vehicles = useMemo(() => {
    const list = fleet.vehicles.map((v) => matchTripPackage(v, trip));
    const price = (v, fallback) => (v.hasPrice ? v.priceNum : fallback);
    if (sort === 'price_asc') list.sort((a, b) => price(a, Infinity) - price(b, Infinity));
    if (sort === 'price_desc') list.sort((a, b) => price(b, -1) - price(a, -1));
    if (sort === 'available') list.sort((a, b) => b.availableCount - a.availableCount);
    return list;
  }, [fleet.vehicles, trip, sort]);

  const refresh = async () => {
    setRefreshing(true);
    await fleet.reload();
    setRefreshing(false);
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={target ? refresh : undefined}
      hero={
        <Hero
          title="Available EVs"
          subtitle={trip?.pickupAt ? `${formatDateTime(trip.pickupAt)} – ${formatDateTime(trip.dropAt)}` : 'Choose your ride'}
          onBack={onBack}
        >
          <Pressable onPress={onOpenLocation} style={styles.zone}>
            <Ionicons name="location" size={16} color={colors.lime} />
            <Text style={styles.zoneText} numberOfLines={1}>{zoneName || 'Select a zone'}</Text>
            <Text style={styles.change}>Change</Text>
            <Ionicons name="chevron-down" size={14} color={colors.white} />
          </Pressable>
        </Hero>
      }
    >
      {fleet.status === 'idle' ? (
        <StateView icon="location-outline" title="Choose a zone" message="Select a pickup zone to see available EVs." action="Select zone" onAction={onOpenLocation} />
      ) : null}
      {fleet.status === 'auth' ? (
        <StateView icon="lock-closed-outline" title="Sign in to see available EVs" message="Live vehicle availability is shown after you sign in." action="Sign in" onAction={onLogin} />
      ) : null}
      {fleet.status === 'loading' ? <Loading label={`Checking availability in ${zoneName}…`} /> : null}
      {fleet.status === 'error' ? (
        <StateView tone="error" icon="cloud-offline-outline" title="Couldn't load vehicles" message={fleet.error} action="Try again" onAction={fleet.reload} />
      ) : null}
      {fleet.status === 'ready' && !vehicles.length ? (
        <StateView title={`No EVs available in ${zoneName}`} message="Every vehicle here is currently in use. Try another zone or check again later." action="Choose another zone" onAction={onOpenLocation}>
          <Image source={require('../assets/vehicles/novehicle.png')} style={styles.empty} contentFit="contain" />
        </StateView>
      ) : null}
      {fleet.status === 'ready' && vehicles.length ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }}>
            {SORTS.map((s) => <Chip key={s.id} label={s.label} active={sort === s.id} onPress={() => setSort(s.id)} />)}
          </ScrollView>
          <SectionTitle title={`${vehicles.length} ${vehicles.length === 1 ? 'model' : 'models'} in ${zoneName}`} />
          {vehicles.map((v) => <VehicleCard key={v.id} vehicle={v} onPress={() => onSelectVehicle?.(v)} />)}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  zone: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder, borderRadius: radii.lg, paddingHorizontal: spacing.md, height: 42 },
  zoneText: { flex: 1, color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  change: { color: colors.onPrimarySoft, fontFamily: fonts.semibold, fontSize: 12 },
  empty: { width: 180, height: 130 },
});
