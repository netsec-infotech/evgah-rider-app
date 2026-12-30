import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Footer, Hero, Notice, Screen, StateView, ui } from '../components/ui';
import { ReceiptModal } from '../components/Receipt';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { cancelReservation } from '../services/api';
import { money } from '../utils/receipt';

export default function RideDetailScreen({ ride, onBack }) {
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [receiptRef, setReceiptRef] = useState(null);

  if (!ride) {
    return (
      <Screen hero={<Hero title="Ride details" onBack={onBack} />}>
        <StateView title="Ride not found" action="Go back" onAction={onBack} />
      </Screen>
    );
  }

  const copyId = async () => {
    await Clipboard.setStringAsync(String(ride.id || ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const cancel = () => {
    Alert.alert('Cancel reservation', 'Are you sure you want to cancel this booking?', [
      { text: 'Keep booking', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const res = await cancelReservation(ride.id);
            Alert.alert('Booking cancelled', res?.message || 'Your reservation has been cancelled.');
            onBack?.();
          } catch (e) {
            Alert.alert('Could not cancel', e?.message || 'Unable to cancel this reservation right now.');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const rows = [
    ['Plan', ride.plan],
    ['Ride fare', money(ride.fare)],
    ['Deposit', ride.depositBack ? 'Returned' : money(ride.deposit)],
    ['Payment method', ride.method],
    ['Vehicle number', ride.isAssigned ? ride.vehicleNumber : ''],
    ['Distance', ride.distance],
  ].filter(([, v]) => v);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        hero={<Hero kicker={ride.statusLabel} title={ride.vehicle} subtitle={`#${ride.id}`} onBack={onBack} />}
        footer={<Footer><Button title="View receipt" icon="receipt-outline" onPress={() => setReceiptRef(ride.receiptRef || { id: ride.id, source: 'reservation' })} /></Footer>}
      >
        <Card style={styles.vehicle}>
          <View style={styles.thumb}><Image source={ride.image} style={{ width: 80, height: 70 }} contentFit="contain" /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={typography.h3}>{ride.vehicle}</Text>
            <Pressable onPress={copyId} style={styles.copy}>
              <Text style={typography.small}>{copied ? 'Copied' : `#${ride.id}`}</Text>
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={colors.accent} />
            </Pressable>
          </View>
        </Card>

        {ride.status === 'upcoming' ? <Notice text="Complete KYC and vehicle handover at the station to start this ride." /> : null}

        <Card style={{ gap: spacing.md }}>
          <Stop icon="radio-button-on" label="PICKUP" place={ride.pickup} when={ride.pickupWhen} />
          <View style={ui.divider} />
          <Stop icon="location" label="RETURN" place={ride.drop} when={ride.dropWhen} />
          {ride.pickup && ride.pickup !== '—' ? (
            <Button
              title="Directions to pickup"
              icon="navigate-outline"
              variant="secondary"
              onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ride.pickup)}`).catch(() => {})}
            />
          ) : null}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Text style={typography.h3}>Booking summary</Text>
          {rows.map(([k, v]) => (
            <View key={k} style={ui.between}>
              <Text style={typography.body}>{k}</Text>
              <Text style={typography.bodyStrong}>{v}</Text>
            </View>
          ))}
        </Card>

        {ride.status === 'upcoming' ? <Button title="Cancel reservation" variant="danger" icon="close-circle-outline" loading={cancelling} onPress={cancel} /> : null}
      </Screen>
      <ReceiptModal id={receiptRef?.id} source={receiptRef?.source} onClose={() => setReceiptRef(null)} />
    </View>
  );
}

function Stop({ icon, label, place, when }) {
  return (
    <View style={styles.stop}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={typography.label}>{label}</Text>
        <Text style={styles.place}>{place}</Text>
        <Text style={typography.small}>{when}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 96, height: 84, borderRadius: radii.lg, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stop: { flexDirection: 'row', gap: spacing.md },
  place: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
});
