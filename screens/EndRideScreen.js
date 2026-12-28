import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Footer, Hero, Screen } from '../components/ui';
import { ReceiptDownloadButton, ReceiptLoader } from '../components/Receipt';
import { VehicleImage } from '../components/VehicleCard';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { openPrivacyPolicy } from '../utils/legal';

export default function EndRideScreen({ vehicle, trip, receipt, summary, onDone }) {
  const ref = receipt?.receiptRef || (receipt?.bookingId ? { id: receipt.bookingId, source: 'reservation' } : null);

  return (
    <Screen
      hero={<Hero kicker="Ride ended" title="Ride completed" subtitle={ref ? `#${ref.id}` : undefined} />}
      footer={
        <Footer style={{ gap: spacing.sm }}>
          {ref ? <ReceiptDownloadButton id={ref.id} source={ref.source} variant="secondary" /> : null}
          <Button title="Back to home" icon="home-outline" onPress={onDone} />
        </Footer>
      }
    >
      <Card style={styles.summary}>
        <View style={styles.thumb}><VehicleImage vehicle={vehicle} style={{ width: 64, height: 56 }} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={typography.h3}>{vehicle?.name || 'Your EV'}</Text>
          {trip?.pickupName ? (
            <View style={styles.row}>
              <Ionicons name="location-outline" size={14} color={colors.accent} />
              <Text style={typography.small} numberOfLines={1}>
                {trip.dropName && trip.dropName !== trip.pickupName ? `${trip.pickupName} → ${trip.dropName}` : trip.pickupName}
              </Text>
            </View>
          ) : null}
          {summary?.elapsed ? (
            <View style={styles.row}>
              <Ionicons name="time-outline" size={14} color={colors.accent} />
              <Text style={typography.small}>Duration {summary.elapsed}</Text>
            </View>
          ) : null}
        </View>
      </Card>

      {ref ? <ReceiptLoader id={ref.id} source={ref.source} /> : null}

      <Text style={styles.privacy}>
        Your data is handled as per our{' '}
        <Text style={styles.link} onPress={openPrivacyPolicy}>Privacy Policy</Text>
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 76, height: 68, borderRadius: radii.lg, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  privacy: { ...typography.caption, textAlign: 'center' },
  link: { fontFamily: fonts.bold, color: colors.accent },
});
