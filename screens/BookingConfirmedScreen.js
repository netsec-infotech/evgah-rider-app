import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Footer, Hero, IconButton, Loading, Notice, Screen } from '../components/ui';
import { ReceiptDownloadButton, ReceiptLoader } from '../components/Receipt';
import { VehicleImage } from '../components/VehicleCard';
import { Text } from '../theme/Text';
import { colors, radii, spacing, typography } from '../theme';
import { formatDateTime } from '../utils/booking';
import { SUPPORT_TOLL_FREE, SUPPORT_TOLL_FREE_TEL } from '../utils/support';

export default function BookingConfirmedScreen({ vehicle, trip, receipt, onBack, onStart }) {
  const payuId = receipt?.txnid || receipt?.payu_id;
  const id = receipt?.reservationId || payuId || receipt?.bookingId;
  const source = receipt?.reservationId ? 'reservation' : payuId ? 'payu' : 'reservation';
  const syncing = receipt?.syncState === 'pending';

  return (
    <Screen
      hero={
        <Hero
          kicker="Booking confirmed"
          title="You're all set"
          subtitle={id ? `Booking #${id}` : undefined}
          onBack={onBack}
          right={<IconButton icon="call-outline" label="Call support" onPress={() => Linking.openURL(SUPPORT_TOLL_FREE_TEL).catch(() => {})} />}
        />
      }
      footer={
        <Footer style={{ gap: spacing.sm }}>
          {!syncing && id ? <ReceiptDownloadButton id={id} source={source} variant="secondary" /> : null}
          <Button title="View my rides" icon="arrow-forward" onPress={onStart} />
        </Footer>
      }
    >
      <Card style={styles.summary}>
        <View style={styles.thumb}><VehicleImage vehicle={vehicle} style={{ width: 64, height: 56 }} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={typography.h3}>{vehicle?.name || 'Your EV'}</Text>
          {trip?.pickupName ? <Text style={typography.small}>{trip.pickupName}</Text> : null}
          {trip?.pickupAt ? <Text style={typography.caption}>{formatDateTime(trip.pickupAt)} – {formatDateTime(trip.dropAt)}</Text> : null}
        </View>
      </Card>

      {receipt?.syncState === 'failed' ? (
        <Notice tone="warning" text="Your payment went through, but we couldn't confirm the reservation yet. Please check My Rides or contact support." />
      ) : null}

      {syncing ? <Loading label="Preparing your receipt…" /> : <ReceiptLoader id={id} source={source} retries={3} />}

      <Pressable onPress={() => Linking.openURL(SUPPORT_TOLL_FREE_TEL).catch(() => {})} style={styles.help}>
        <Ionicons name="help-buoy-outline" size={16} color={colors.accent} />
        <Text style={[typography.small, { color: colors.accent }]}>Need help? Call {SUPPORT_TOLL_FREE}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 76, height: 68, borderRadius: radii.lg, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  help: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
