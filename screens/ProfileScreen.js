import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Card, Chip, Hero, IconButton, Loading, Notice, Screen, StateView, TabBar, ui, useCompact } from '../components/ui';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, spacing, typography } from '../theme';
import { apiPost, deleteRiderAccount, fetchRiderMetrics, fetchRiderProfile, getKycStatus, getStoredRider, last10, resolveMediaUrl, unwrap } from '../services/api';
import { fmt, normalizeMetrics } from '../utils/metrics';
import { kycTone } from '../utils/kyc';
import { openPrivacyPolicy } from '../utils/legal';
import { SUPPORT_TOLL_FREE, callTollFree } from '../utils/support';

function Stat({ icon, value, label, color = colors.accent }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={typography.caption}>{label}</Text>
    </View>
  );
}

function Impact({ metrics }) {
  const [idx, setIdx] = useState(0);
  const period = metrics.periods[idx] || metrics.periods[0];
  const max = period ? Math.max(0, ...period.series.map((s) => s.value)) : 0;
  const extras = [
    metrics.treesEquivalent != null && { icon: 'leaf-outline', label: 'Trees equivalent', value: fmt(metrics.treesEquivalent) },
    metrics.petrolSavedLitres != null && { icon: 'water-outline', label: 'Petrol saved', value: fmt(metrics.petrolSavedLitres, 'L') },
  ].filter(Boolean);

  return (
    <Card style={{ gap: spacing.md }}>
      <Text style={typography.h3}>CO₂ savings</Text>
      {period ? (
        <>
          <View style={styles.chips}>
            {metrics.periods.map((p, i) => <Chip key={p.key} label={p.label} active={p.key === period.key} onPress={() => setIdx(i)} />)}
          </View>
          <View style={ui.between}>
            <View>
              <Text style={typography.h1}>{fmt(period.co2SavedKg, 'kg')}</Text>
              <Text style={typography.caption}>{fmt(period.distanceKm, 'km')} · {fmt(period.rides)} rides</Text>
            </View>
            {period.changePct != null ? (
              <View style={[styles.delta, period.changePct < 0 && { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name={period.changePct < 0 ? 'trending-down' : 'trending-up'} size={14} color={period.changePct < 0 ? colors.textMuted : colors.successStrong} />
                <Text style={[styles.deltaText, period.changePct < 0 && { color: colors.textMuted }]}>{`${period.changePct > 0 ? '+' : ''}${fmt(period.changePct)}%`}</Text>
              </View>
            ) : null}
          </View>
          {period.series.length && max > 0 ? (
            <View style={styles.chart}>
              {period.series.map((s, i) => (
                <View key={`${s.label}-${i}`} style={styles.barCol}>
                  <View style={styles.track}>
                    <LinearGradient colors={gradients.accent} style={[styles.bar, { height: `${Math.max(3, (s.value / max) * 100)}%` }]} />
                  </View>
                  <Text style={styles.barLabel} numberOfLines={1}>{s.label}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={typography.small}>No savings recorded for this period yet.</Text>
          )}
        </>
      ) : (
        <>
          <Text style={typography.h1}>{fmt(metrics.co2SavedKg, 'kg')}</Text>
          <Text style={typography.small}>Total CO₂ saved across your rides. Monthly breakdowns are not available yet.</Text>
        </>
      )}
      {extras.length ? (
        <View style={styles.extras}>
          {extras.map((e) => (
            <View key={e.label} style={styles.extra}>
              <Ionicons name={e.icon} size={16} color={colors.successStrong} />
              <View style={{ flex: 1 }}>
                <Text style={typography.bodyStrong}>{e.value}</Text>
                <Text style={typography.caption}>{e.label}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function MenuItem({ icon, title, badge, badgeTone, danger, onPress, last }) {
  const tone = { success: [colors.successBg, colors.successStrong], warning: [colors.warningBg, colors.warningStrong], error: [colors.dangerBg, colors.danger] }[badgeTone] || [colors.tint, colors.accent];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.item, !last && styles.itemBorder, pressed && { opacity: 0.6 }]}>
      <View style={[styles.itemIcon, danger && { backgroundColor: colors.dangerBg }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.accent} />
      </View>
      <Text style={[typography.bodyStrong, { flex: 1 }, danger && { color: colors.danger }]} numberOfLines={1}>{title}</Text>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: tone[0] }]}>
          <Text style={[styles.badgeText, { color: tone[1] }]}>{badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
    </Pressable>
  );
}

export default function ProfileScreen({
  profile,
  kycStatus,
  onEdit,
  onKyc,
  onRefer,
  onOffers,
  onHelp,
  onPreferences,
  onAbout,
  onLogout,
  onOpenHome,
  onOpenMyRide,
  onOpenScan,
  onOpenWallet,
  onUpdateAvatar,
}) {
  const compact = useCompact();
  const [mobile, setMobile] = useState(last10(profile?.phone));
  const [avatar, setAvatar] = useState(profile?.avatar || '');
  const [remoteName, setRemoteName] = useState('');
  const [status, setStatus] = useState(kycStatus || '');
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = useCallback(async () => {
    let phone = last10(profile?.phone);
    if (!phone) {
      const stored = await getStoredRider();
      phone = last10(stored?.mobile || stored?.phone);
    }
    setMobile(phone);
    if (!phone) {
      setError('Sign in again to load your profile.');
      setLoading(false);
      return;
    }
    const [m, p, k] = await Promise.allSettled([
      fetchRiderMetrics(phone),
      fetchRiderProfile(phone, { forceRefresh: true }).then(unwrap),
      getKycStatus(phone).then(unwrap),
    ]);
    const mData = m.status === 'fulfilled' ? m.value : null;
    const pData = p.status === 'fulfilled' ? p.value : null;
    if (mData || pData) {
      setMetrics(normalizeMetrics(mData, pData));
      setError('');
    } else {
      setError(m.reason?.message || 'Could not load your profile.');
    }
    const r = pData?.renter || pData;
    if (r?.rider_name) setRemoteName(r.rider_name);
    if (r?.avatar_url) setAvatar(r.avatar_url);
    const kData = k.status === 'fulfilled' ? k.value : null;
    const next = kData?.kyc_status || pData?.kyc_status || '';
    if (next) {
      const unsubmitted = kycTone(next) === 'warning' && kData && kData.digilocker_verified === false && !kData.selfie_captured;
      setStatus(unsubmitted ? 'Pending' : next);
    }
    setLoading(false);
  }, [profile?.phone]);

  useEffect(() => { load(); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const name = profile?.name || remoteName || 'Evegah rider';

  const pickAvatar = async () => {
    try {
      const { status: perm } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm !== 'granted') {
        Alert.alert('Photo access needed', 'Please allow gallery access to change your profile picture.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
      const asset = !result.canceled && result.assets?.[0];
      if (!asset?.base64) return;
      const uri = `data:image/jpeg;base64,${asset.base64}`;
      const previous = avatar;
      setAvatar(uri);
      try {
        await apiPost('/renters/profile', { rider_name: profile?.name || remoteName, mobile, email: profile?.email, gender: profile?.gender, avatar: uri, avatar_url: uri });
        onUpdateAvatar?.(uri);
      } catch (err) {
        setAvatar(previous);
        Alert.alert('Could not update photo', err?.message || 'Please try again.');
      }
    } catch (err) {
      Alert.alert('Could not open photos', err?.message || 'Please try again.');
    }
  };

  const confirmLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => onLogout?.() },
    ]);
  };

  const confirmDelete = () => {
    if (deleting) return;
    Alert.alert(
      'Delete account',
      'This permanently deletes your Evegah account, KYC details and ride history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            setDeleteError('');
            try {
              await deleteRiderAccount(mobile);
              Alert.alert('Account deleted', 'Your account has been deleted.');
              onLogout?.();
            } catch (err) {
              setDeleting(false);
              const message = err?.message || 'Please try again or contact support.';
              setDeleteError(message);
              Alert.alert('Could not delete account', message);
            }
          },
        },
      ]
    );
  };

  const groups = [
    {
      title: 'Rides',
      items: [
        { icon: 'bicycle-outline', title: 'Your ride bookings', onPress: onOpenMyRide },
        { icon: 'chatbubble-ellipses-outline', title: 'Help & support', onPress: onHelp },
        { icon: 'call-outline', title: 'Toll-free helpline', badge: SUPPORT_TOLL_FREE, onPress: callTollFree },
      ],
    },
    {
      title: 'Rewards',
      items: [
        { icon: 'people-outline', title: 'Refer a friend', onPress: onRefer },
        { icon: 'pricetag-outline', title: 'Coupons & offers', onPress: onOffers },
      ],
    },
    {
      title: 'Account',
      items: [
        { icon: 'person-outline', title: 'Personal information', onPress: onEdit },
        { icon: 'document-text-outline', title: 'KYC verification', badge: status || 'Pending', badgeTone: kycTone(status), onPress: onKyc },
        { icon: 'settings-outline', title: 'Settings & preferences', onPress: onPreferences },
        { icon: 'shield-checkmark-outline', title: 'Privacy policy', onPress: openPrivacyPolicy },
        { icon: 'information-circle-outline', title: 'About Evegah', onPress: onAbout },
      ],
    },
    {
      title: 'Session',
      items: [
        { icon: 'log-out-outline', title: 'Log out', onPress: confirmLogout },
        { icon: 'trash-outline', title: deleting ? 'Deleting account…' : 'Delete account', danger: true, onPress: confirmDelete },
      ],
    },
  ];

  const avatarUri = resolveMediaUrl(avatar);
  const size = compact ? 52 : 60;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        withTabBar
        refreshing={refreshing}
        onRefresh={refresh}
        hero={
          <Hero title="Profile" right={<IconButton icon="create-outline" label="Edit profile" onPress={onEdit} />}>
            <View style={styles.identity}>
              <Pressable accessibilityLabel="Change profile photo" onPress={pickAvatar} style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
                ) : (
                  <Ionicons name="person" size={26} color={colors.white} />
                )}
                <View style={styles.camera}><Ionicons name="camera" size={11} color={colors.primary} /></View>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                <Text style={styles.riderId} numberOfLines={1}>
                  {metrics?.riderId ? `Rider ID ${metrics.riderId}` : loading ? 'Loading rider ID…' : 'Rider ID unavailable'}
                </Text>
              </View>
            </View>
          </Hero>
        }
      >
        {loading ? <Loading label="Loading your riding stats" /> : null}
        {!loading && error && !metrics ? (
          <Card><StateView tone="error" icon="cloud-offline-outline" title="Couldn't load your stats" message={error} action="Try again" onAction={refresh} /></Card>
        ) : null}
        {error && metrics ? <Notice tone="warning" text={error} /> : null}
        {metrics ? (
          <>
            <Card style={styles.stats}>
              <Stat icon="bicycle" value={fmt(metrics.totalRides)} label="Rides" />
              <View style={styles.vDivider} />
              <Stat icon="navigate-outline" value={fmt(metrics.distanceKm, 'km')} label="Distance" />
              <View style={styles.vDivider} />
              <Stat icon="leaf" value={fmt(metrics.co2SavedKg, 'kg')} label="CO₂ saved" color={colors.success} />
            </Card>
            <Impact metrics={metrics} />
          </>
        ) : null}

        {groups.map((g) => (
          <View key={g.title} style={{ gap: spacing.sm }}>
            <Text style={typography.label}>{g.title.toUpperCase()}</Text>
            <Card style={{ paddingVertical: 0 }}>
              {g.items.map((item, i) => <MenuItem key={item.icon} {...item} last={i === g.items.length - 1} />)}
            </Card>
          </View>
        ))}
        {deleteError ? <Notice tone="error" text={deleteError} /> : null}
      </Screen>
      <TabBar active="profile" handlers={{ home: onOpenHome, rides: onOpenMyRide, scan: onOpenScan, wallet: onOpenWallet }} />
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { backgroundColor: colors.glass, borderWidth: 2, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center' },
  camera: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 17, color: colors.white },
  riderId: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.onPrimaryMuted, marginTop: 2 },
  stats: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  stat: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  statValue: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  vDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.borderSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.successBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill },
  deltaText: { fontFamily: fonts.bold, fontSize: 12, color: colors.successStrong },
  chart: { flexDirection: 'row', gap: 6, height: 120 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  track: { flex: 1, width: '70%', maxWidth: 28, justifyContent: 'flex-end', backgroundColor: colors.tint, borderRadius: radii.sm, overflow: 'hidden' },
  bar: { width: '100%', borderRadius: radii.sm },
  barLabel: { fontFamily: fonts.medium, fontSize: 9.5, color: colors.textMuted },
  extras: { flexDirection: 'row', gap: spacing.sm },
  extra: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.successBg, borderRadius: radii.md, padding: spacing.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  itemIcon: { width: 36, height: 36, borderRadius: radii.md, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  badgeText: { fontFamily: fonts.bold, fontSize: 10.5 },
});
