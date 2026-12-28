import { Hero, TabBar } from '../components/ui';
import { layout, colors } from '../theme';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../theme/Text';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardEnter } from '../utils/cardEnter';
import { apiGet, getStoredRider, last10 } from '../services/api';

const PURPLE = colors.primary;

export default function ScanScreen({
  onOpenHome,
  onOpenMyRide,
  onOpenProfile,
  onOpenWallet,
  onFindNearby,
  onScan,
  onBluetooth,
  phone,
}) {
  const insets = useSafeAreaInsets();
  const [flashOn, setFlashOn] = useState(false);
  const [activeRide, setActiveRide] = useState(null);

  useEffect(() => {
    let mounted = true;
    async function checkActive() {
      try {
        let mobile = last10(phone);
        if (!mobile) {
          const stored = await getStoredRider();
          mobile = last10(stored?.mobile || stored?.phone);
        }
        if (!mobile) return;
        const res = await apiGet(`/reservations/active-ride?mobile=${mobile}`);
        if (mounted && res?.has_active_ride && res?.data) {
          setActiveRide(res.data);
        } else if (mounted) {
          const actRes = await apiGet(`/rides/active/${mobile}`).catch(() => null);
          if (mounted && actRes?.data?.active_ride) {
            setActiveRide(actRes.data.active_ride);
          }
        }
      } catch (_) {}
    }
    checkActive();
    return () => {
      mounted = false;
    };
  }, [phone]);

  const handleScanGuard = () => {
    if (activeRide) {
      Alert.alert(
        'Active Ride In Progress',
        `You currently have an active ride on vehicle ${activeRide.vehicle_number || activeRide.vehicle_id || 'EV'}. Evegah permits one active ride at a time. Please complete your current ride before unlocking another vehicle.`,
        [
          { text: 'View Active Ride', onPress: () => onOpenMyRide?.() },
          { text: 'Dismiss', style: 'cancel' },
        ]
      );
      return;
    }
    onScan?.();
  };

  const handleBluetoothGuard = () => {
    if (activeRide) {
      Alert.alert(
        'Active Ride In Progress',
        `You currently have an active ride on vehicle ${activeRide.vehicle_number || activeRide.vehicle_id || 'EV'}. Evegah permits one active ride at a time. Please complete your current ride before unlocking another vehicle.`,
        [
          { text: 'View Active Ride', onPress: () => onOpenMyRide?.() },
          { text: 'Dismiss', style: 'cancel' },
        ]
      );
      return;
    }
    onBluetooth?.();
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Hero title="Scan to unlock" subtitle="Scan the QR code on the scooter to start your ride." />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: 16, paddingBottom: layout.tabBarSpace + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {activeRide && (
          <Pressable style={styles.activeRideNotice} onPress={() => onOpenMyRide?.()}>
            <View style={styles.activeRideNoticeDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeRideNoticeTitle}>Active Ride In Progress</Text>
              <Text style={styles.activeRideNoticeSub}>
                {activeRide.vehicle_number || activeRide.vehicle_id ? `Plate: ${activeRide.vehicle_number || activeRide.vehicle_id}` : 'EV ongoing ride'} · Tap to resume
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={16} color={colors.success} />
          </Pressable>
        )}

        <Pressable onPress={handleScanGuard}>
        <Animated.View entering={cardEnter(0)} style={styles.scanner}>
          <Text style={styles.alignText}>Align QR code within the frame</Text>
          <Text style={styles.tapHint}>Tap the frame to scan</Text>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          <Pressable onPress={() => setFlashOn((on) => !on)} style={styles.flash}>
            <Ionicons name={flashOn ? 'flash' : 'flash-outline'} size={20} color={colors.white} />
          </Pressable>
          <Text style={styles.flashLabel}>Flashlight</Text>
        </Animated.View>
        </Pressable>

        <Animated.View entering={cardEnter(1)}>
        <Pressable style={styles.secureCard}>
          <View style={styles.secureIcon}>
            <Ionicons name="shield-checkmark" size={20} color={PURPLE} />
          </View>
          <View style={styles.secureCopy}>
            <Text style={styles.secureTitle}>Safe & Secure</Text>
            <Text style={styles.secureSub}>
              Every ride is protected with smart security and IoT tracking.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B0B0B6" />
        </Pressable>
        </Animated.View>

        <Text style={styles.section}>Other options</Text>
        <Animated.View entering={cardEnter(2)} style={styles.optionRow}>
          <Pressable style={styles.optionCard}>
            <View style={[styles.optionIcon, { backgroundColor: colors.tint }]}>
              <Ionicons name="keypad" size={18} color={PURPLE} />
            </View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>Enter Scooter ID</Text>
              <Text style={styles.optionSub}>Manually enter ID</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#C4C4C8" />
          </Pressable>
          <Pressable onPress={onFindNearby} style={styles.optionCard}>
            <View style={[styles.optionIcon, { backgroundColor: colors.tint }]}>
              <Ionicons name="location" size={18} color={PURPLE} />
            </View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>Find Nearby</Text>
              <Text style={styles.optionSub}>View on map</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#C4C4C8" />
          </Pressable>
        </Animated.View>

        <Animated.View entering={cardEnter(3)}>
          <Pressable onPress={handleBluetoothGuard} style={styles.secureCard}>
            <View style={styles.secureIcon}>
              <Ionicons name="bluetooth" size={20} color={PURPLE} />
            </View>
            <View style={styles.secureCopy}>
              <Text style={styles.secureTitle}>Bluetooth</Text>
              <Text style={styles.secureSub}>Unlock a scooter next to you</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#B0B0B6" />
          </Pressable>
        </Animated.View>

        <Animated.View entering={cardEnter(4)}>
        <Pressable style={styles.greenCard}>
          <View style={styles.greenIcon}>
            <Ionicons name="leaf" size={18} color="#1F8A4C" />
          </View>
          <View style={styles.secureCopy}>
            <Text style={styles.greenTitle}>Ride Green, Save Earth!</Text>
            <Text style={styles.greenSub}>
              Choose e-scooters for a cleaner and greener city.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#8FBF9F" />
        </Pressable>
        </Animated.View>
      </ScrollView>

      <TabBar active="scan" handlers={{ home: onOpenHome, rides: onOpenMyRide, wallet: onOpenWallet, profile: onOpenProfile }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headCopy: {
    flex: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  helpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#EFEFF2',
  },
  helpText: {
    fontSize: 12,
    fontWeight: '700',
    color: PURPLE,
  },
  scanner: {
    marginTop: 18,
    height: 300,
    borderRadius: 24,
    backgroundColor: '#1B1430',
    overflow: 'hidden',
    alignItems: 'center',
  },
  alignText: {
    marginTop: 22,
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
  },
  corner: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderColor: '#D7C4FF',
  },
  cornerTL: {
    top: 64,
    left: 36,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 64,
    right: 36,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 78,
    left: 36,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 78,
    right: 36,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  flash: {
    position: 'absolute',
    bottom: 36,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: PURPLE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashLabel: {
    position: 'absolute',
    bottom: 14,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  tapHint: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.55)',
  },
  secureCard: {
    marginTop: 14,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#F0F0F2',
  },
  secureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secureCopy: {
    flex: 1,
  },
  secureTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  secureSub: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  section: {
    marginTop: 20,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#6E6E6E',
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  optionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F0F0F2',
    gap: 10,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCopy: {
    minHeight: 38,
  },
  optionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  optionSub: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textMuted,
  },
  greenCard: {
    marginTop: 12,
    backgroundColor: '#F3FBF6',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#D9F0E2',
  },
  greenIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E3F6EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1B6B3A',
  },
  greenSub: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: '#6A9A7C',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  tabLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  tabLabelActive: {
    color: PURPLE,
    fontWeight: '700',
  },
  scanButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: PURPLE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
    shadowColor: PURPLE,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  scanQr: {
    position: 'absolute',
    top: 15,
    left: 15,
  },
  activeRideNotice: {
    marginBottom: 14,
    backgroundColor: colors.successBg,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: colors.successBorder,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  activeRideNoticeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.successBright,
  },
  activeRideNoticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#065F46',
  },
  activeRideNoticeSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#047857',
    marginTop: 2,
  },
});
