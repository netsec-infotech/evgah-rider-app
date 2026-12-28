import { colors } from '../theme';
import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../theme/Text';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardEnter } from '../utils/cardEnter';
import { apiGet, getStoredRider, last10, shortDate } from '../services/api';
import { rideReceiptRef } from '../utils/receipt';
import { VEHICLE_RANGE } from '../utils/vehicleRange';
import { Loading, StateView, TabBar, useCompact } from '../components/ui';

const BRAND_PURPLE = '#240B4C';
const BRAND_PURPLE_ACCENT = colors.accent;
const BRAND_VIOLET = colors.violet;

const IMAGES = {
  mink: require('../assets/home/vehicle-mink.png'),
  city: require('../assets/home/vehicle-city.png'),
  fly: require('../assets/home/vehicle-fly.png'),
  pro: require('../assets/home/vehicle-pro.png'),
};

const CITY_SCOOTER_HERO = require('../assets/home/vehicle-city.png');
const EMPTY_ART = require('../assets/rides/no-rides.png');

function artFor(name) {
  const value = String(name || '').toLowerCase();
  if (value.includes('mink')) return { image: IMAGES.mink, tint: colors.tint, line: 'Smooth city miles' };
  if (value.includes('city')) return { image: IMAGES.city, tint: colors.tint, line: 'Power for every route' };
  if (value.includes('fly')) return { image: IMAGES.fly, tint: '#EEF2FF', line: 'Light for every day' };
  if (value.includes('pro')) return { image: IMAGES.pro, tint: '#FFF7ED', line: 'Built for longer rides' };
  return { image: IMAGES.city, tint: colors.tint, line: 'Quiet across town' };
}

function rideStatus(item) {
  const rawStatus = typeof item === 'object' && item !== null ? (item.status || item.ride_status || '') : item;
  const status = String(rawStatus || '').toLowerCase().trim();
  const isCancelled = status.includes('cancel') || status.includes('reject') || status.includes('refund');
  const isCompleted = status.includes('complet') || status.includes('ended') || status.includes('return') || status.includes('clos');

  if (isCancelled) return ['cancelled', 'Cancelled'];
  if (isCompleted) return ['completed', 'Completed'];

  // Only genuinely live / in-progress trips are ONGOING
  const isOngoing =
    status === 'active ride' ||
    status === 'ongoing' ||
    status === 'in ride' ||
    status === 'in_progress' ||
    status === 'started' ||
    status === 'live' ||
    status === 'active';

  if (isOngoing) {
    return ['ongoing', 'Active Ride'];
  }

  // Pre-trip bookings, reservations, paid, confirmed, allocated -> UPCOMING
  if (
    status.includes('upcoming') ||
    status.includes('confirm') ||
    status.includes('reserved') ||
    status.includes('paid') ||
    status.includes('pending') ||
    status.includes('allocated') ||
    status.includes('booked')
  ) {
    return ['upcoming', 'In Process'];
  }

  return ['completed', 'Completed'];
}

function formatRentalTime(timeStr, dateStr) {
  if (timeStr && typeof timeStr === 'string' && timeStr.trim().length > 0) {
    const clean = timeStr.trim();
    if (clean.includes(':')) {
      const parts = clean.split(':');
      const h = parseInt(parts[0], 10);
      const m = (parts[1] || '00').slice(0, 2);
      if (!isNaN(h)) {
        const isPM = h >= 12;
        const h12 = h % 12 || 12;
        return `${h12}:${m} ${isPM ? 'PM' : 'AM'}`;
      }
    }
    return clean;
  }
  if (dateStr) {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
    }
  }
  return '';
}

function mapRide(item) {
  const [status, statusLabel] = rideStatus(item);
  const art = artFor(item.vehicle_model || item.evegah_model_name);
  const rawDep = item.deposit != null ? item.deposit : (item.deposit_amount != null ? item.deposit_amount : (item.security_deposit != null ? item.security_deposit : 0));
  const pDate = shortDate(item.start_date || item.pickup_date || item.rental_start_date || item.created_at);
  const pTime = formatRentalTime(
    item.reservation_time || item.pickup_time || item.rental_time || item.start_time,
    item.pickup_datetime || item.rental_start_date || item.start_date || item.created_at
  );
  const dDate = shortDate(item.end_date || item.drop_date || item.return_date || item.created_at);
  const dTime = formatRentalTime(
    item.drop_time || item.return_time || item.end_time,
    item.drop_datetime || item.return_date || item.end_date || item.drop_date || item.created_at
  );

  return {
    id: item.reservation_id || item.ride_id || item.id,
    receiptRef: rideReceiptRef(item, item.id),
    status,
    statusLabel,
    vehicle: item.vehicle_model || item.evegah_model_name || 'Evegah City',
    vehicleNumber: item.vehicle_number || item.vehicle_id || null,
    batteryId: item.battery_id || null,
    batteryPct: item.battery_pct ? Math.round(item.battery_pct) : null,
    isAssigned: Boolean(item.vehicle_number && item.vehicle_number !== '—' && item.vehicle_number !== 'EV-DEFAULT'),
    line: art.line,
    tint: art.tint,
    image: art.image,
    pickup: item.pickup_zone || item.pickup_location || item.zone || '—',
    drop: item.drop_zone || item.drop_location || item.pickup_zone || item.zone || '—',
    pickupDate: pDate,
    pickupTime: pTime,
    pickupWhen: [pDate, pTime].filter(Boolean).join(' · '),
    dropDate: dDate,
    dropTime: dTime,
    dropWhen: [dDate, dTime].filter(Boolean).join(' · '),
    rawDate: item.start_date || item.pickup_date || item.rental_start_date || item.created_at,
    rawCreatedAt: item.created_at || item.start_date || item.pickup_date || new Date().toISOString(),
    span: item.package_type || 'Daily',
    distance: item.distance_km ? `${item.distance_km} km` : '',
    range: VEHICLE_RANGE,
    topSpeed: item.top_speed ? `${item.top_speed} km/h` : (item.topSpeed || ''),
    battery: item.battery_pct ? `${Math.round(item.battery_pct)}%` : '',
    plan: item.package_type || 'Daily',
    fare: Number(item.fare != null ? item.fare : (item.total_amount != null ? item.total_amount : 0)),
    deposit: Number(rawDep),
    depositBack: String(item.deposit_status || '').toLowerCase().includes('return'),
    method: item.payment_mode || item.payment_method || '',
    raw: item,
  };
}

const FILTERS = [
  { id: 'all', label: 'All Rides', icon: 'layers-outline' },
  { id: 'ongoing', label: 'Active Ride', icon: 'flash-outline' },
  { id: 'upcoming', label: 'In Process', icon: 'hourglass-outline' },
  { id: 'completed', label: 'Completed', icon: 'checkmark-done-outline' },
  { id: 'cancelled', label: 'Cancelled', icon: 'close-circle-outline' },
];

const DASHBOARD_STATS = [
  { id: 'ongoing', label: 'Active', glow: '#86EFAC' },
  { id: 'upcoming', label: 'In Process', glow: '#FDE047' },
  { id: 'completed', label: 'Completed', glow: '#93C5FD' },
  { id: 'cancelled', label: 'Cancelled', glow: '#FCA5A5' },
];

const STATUS_RANK = { ongoing: 0, upcoming: 1, completed: 2, cancelled: 3 };

const STATUS_THEME = {
  ongoing: {
    bg: colors.successBg,
    border: colors.successBorder,
    text: '#047857',
    dot: colors.success,
  },
  upcoming: {
    bg: '#FEFCE8',
    border: colors.warningBorder,
    text: '#A16207',
    dot: '#EAB308',
  },
  completed: {
    bg: colors.infoBg,
    border: colors.infoBorder,
    text: colors.infoStrong,
    dot: colors.info,
  },
  cancelled: {
    bg: colors.dangerBg,
    border: colors.dangerBorder,
    text: colors.dangerStrong,
    dot: colors.danger,
  },
};

export default function MyRidesScreen({
  onOpenHome,
  onOpenScan,
  onOpenProfile,
  onOpenWallet,
  onOpenRide,
  phone,
}) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [rides, setRides] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadState, setLoadState] = useState({ status: 'loading', error: '' });
  const compact = useCompact();

  const fetchRides = useCallback(async () => {
    let mobile = last10(phone);
    if (!mobile) {
      try {
        const stored = await getStoredRider();
        mobile = last10(stored?.mobile || stored?.phone);
      } catch (_) {}
    }
    if (!mobile) {
      setLoadState({ status: 'error', error: 'Sign in again to see your rides.' });
      return;
    }
    try {
      const body = await apiGet(`/reservations?mobile=${mobile}&limit=50`, { forceRefresh: true });
      const seenBookings = new Set();
      let list = (body?.data || []).filter((r) => {
        const key = String(r.transaction_id || r.txnid || r.reservation_id || r.id || '');
        if (!key) return true;
        if (seenBookings.has(key)) return false;
        seenBookings.add(key);
        return true;
      });
      // Also check if there is an active ride in /rides/active or /reservations/active-ride
      let activeRideItem = null;
      try {
        const actRes = await apiGet(`/rides/active/${mobile}`);
        if (actRes?.data?.active_ride) {
          activeRideItem = actRes.data.active_ride;
        }
      } catch (_) {}

      if (!activeRideItem) {
        try {
          const resAct = await apiGet(`/reservations/active-ride?mobile=${mobile}`);
          if (resAct?.has_active_ride && resAct?.data) {
            activeRideItem = resAct.data;
          }
        } catch (_) {}
      }

      if (activeRideItem) {
        const ar = activeRideItem;
        const arKeys = [ar.reservation_id, ar.booking_id, ar.transaction_id, ar.id]
          .filter(Boolean)
          .map(String);
        const arVehicle = String(ar.vehicle_id || ar.registration_number || ar.vehicle_number || '');
        let matchIdx = list.findIndex((r) =>
          [r.reservation_id, r.booking_id, r.transaction_id, r.id]
            .filter(Boolean)
            .some((k) => arKeys.includes(String(k)))
        );
        if (matchIdx < 0) {
          matchIdx = list.findIndex((r) => {
            const s = String(r.status || '').toLowerCase();
            const live = s.includes('active') || s.includes('ongoing') || s.includes('progress') || s.includes('started');
            const sameVehicle = arVehicle && String(r.vehicle_number || r.vehicle_id || r.registration_number || '') === arVehicle;
            return live || sameVehicle;
          });
        }
        if (matchIdx >= 0) {
          list[matchIdx] = {
            ...list[matchIdx],
            ...ar,
            status: 'Active Ride',
            vehicle_number: ar.vehicle_id || ar.registration_number || list[matchIdx].vehicle_number,
            battery_id: ar.battery_id || list[matchIdx].battery_id,
          };
        } else {
          list = [
            {
              ...ar,
              reservation_id: ar.reservation_id || `RIDE_${ar.id}`,
              status: 'Active Ride',
              vehicle_number: ar.vehicle_id || ar.registration_number,
              battery_id: ar.battery_id,
              fare: ar.rent || ar.total_amount || 0,
              deposit: ar.deposit || 0,
              package_type: ar.package_name || ar.package_type || 'Daily Pass',
            },
            ...list,
          ];
        }
      }

      if (list.length > 0) {
        const mapped = list.map(mapRide);
        // Enforce strict singleton active ride constraint:
        // Exactly AT MOST ONE ride can ever be in 'ongoing' state at any given time.
        let activeRideFound = false;
        const singleActiveRides = mapped.map((ride) => {
          if (ride.status === 'ongoing') {
            if (!activeRideFound) {
              activeRideFound = true;
              return ride;
            }
            // Demote any additional / duplicate concurrent rides to upcoming
            return {
              ...ride,
              status: 'upcoming',
              statusLabel: 'In Process',
            };
          }
          return ride;
        });

        setRides(singleActiveRides);
      } else {
        setRides([]);
      }
      setLoadState({ status: 'ready', error: '' });
    } catch (err) {
      setLoadState({ status: 'error', error: err?.message || 'Could not load your rides.' });
    }
  }, [phone]);

  useEffect(() => {
    fetchRides();
  }, [fetchRides]);

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'oldest' | 'fare_high' | 'fare_low'
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | '7days' | '30days'

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRides();
    setRefreshing(false);
  }, [fetchRides]);

  const reset = () => {
    setFilter('all');
    setQuery('');
    setSortBy('newest');
    setDateFilter('all');
  };

  const hasActiveCustomFilter = sortBy !== 'newest' || dateFilter !== 'all';
  const activeFilterCount = (sortBy !== 'newest' ? 1 : 0) + (dateFilter !== 'all' ? 1 : 0);

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    let list = rides.filter((ride) => {
      const statusOk = filter === 'all' || ride.status === filter;
      const text = `${ride.vehicle} ${ride.id} ${ride.pickup} ${ride.drop}`.toLowerCase();
      const textOk = !needle || text.includes(needle);
      if (!statusOk || !textOk) return false;

      if (dateFilter !== 'all') {
        const rideTime = new Date(ride.rawCreatedAt || ride.rawDate || Date.now()).getTime();
        const now = Date.now();
        if (dateFilter === 'today') {
          const oneDay = 24 * 60 * 60 * 1000;
          if (now - rideTime > oneDay) return false;
        } else if (dateFilter === '7days') {
          const sevenDays = 7 * 24 * 60 * 60 * 1000;
          if (now - rideTime > sevenDays) return false;
        } else if (dateFilter === '30days') {
          const thirtyDays = 30 * 24 * 60 * 60 * 1000;
          if (now - rideTime > thirtyDays) return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      // Prioritize active / ongoing ride at the very top of the list
      const aRank = STATUS_RANK[a.status] ?? 3;
      const bRank = STATUS_RANK[b.status] ?? 3;
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      if (sortBy === 'newest') {
        return (new Date(b.rawCreatedAt || 0).getTime()) - (new Date(a.rawCreatedAt || 0).getTime());
      }
      if (sortBy === 'oldest') {
        return (new Date(a.rawCreatedAt || 0).getTime()) - (new Date(b.rawCreatedAt || 0).getTime());
      }
      if (sortBy === 'fare_high') {
        return (b.fare || 0) - (a.fare || 0);
      }
      if (sortBy === 'fare_low') {
        return (a.fare || 0) - (b.fare || 0);
      }
      return 0;
    });

    return list;
  }, [rides, filter, needle, dateFilter, sortBy]);

  const countFor = (id) =>
    id === 'all' ? rides.length : rides.filter((ride) => ride.status === id).length;

  const statusCounts = useMemo(() => {
    const counts = { ongoing: 0, upcoming: 0, completed: 0, cancelled: 0 };
    rides.forEach((r) => {
      if (counts[r.status] != null) counts[r.status] += 1;
    });
    return counts;
  }, [rides]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Pinned Hero Header Banner & Search/Filter Bar */}
      <View style={styles.fixedHeaderArea}>
        <LinearGradient
          colors={[colors.primaryDeep, colors.primaryDark, colors.primaryMid]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroHeader, { paddingTop: insets.top + 10 }]}
        >
          {/* Ambient Background Glows */}
          <View style={styles.glowOrbTop} pointerEvents="none" />
          <View style={styles.glowOrbRight} pointerEvents="none" />

          {/* Top Bar */}
          <View style={styles.topHeaderRow}>
            <View style={styles.kickerPill}>
              <View style={styles.kickerLiveDot} />
              <Text style={styles.topKicker}>EVEGAH Rides</Text>
            </View>
            {visible.length > 0 && (
              <Pressable
                hitSlop={10}
                onPress={() => onOpenRide?.(visible[0])}
                style={styles.latestQuickBtn}
              >
                <Text style={styles.latestQuickText}>Latest Ride</Text>
                <Ionicons name="arrow-up-right-box-outline" size={14} color={colors.onPrimarySoft} />
              </Pressable>
            )}
          </View>

          {/* Hero Content + Scooter Artwork */}
          <View style={styles.heroMainRow}>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroTitle}>My Rides</Text>
              {compact ? null : (
                <Text style={styles.heroSubtitle} numberOfLines={1}>
                  Track your rides, receipts and deposits.
                </Text>
              )}
            </View>

            <Image
              source={CITY_SCOOTER_HERO}
              style={[styles.heroScooter, compact && { height: 40, width: 56 }]}
              contentFit="contain"
            />
          </View>

          {/* Unified Glass Telemetry Strip */}
          <View style={[styles.glassSummaryBar, compact && { marginTop: 6, paddingVertical: 4 }]}>
            {DASHBOARD_STATS.map((stat, idx) => (
              <React.Fragment key={stat.id}>
                {idx > 0 ? <View style={styles.glassStatDivider} /> : null}
                <Pressable
                  onPress={() => setFilter(stat.id)}
                  style={styles.glassStatItem}
                >
                  <View style={styles.glassStatValRow}>
                    <View style={[styles.glassStatDot, { backgroundColor: STATUS_THEME[stat.id].dot }]} />
                    <Text style={[styles.glassStatValue, { color: stat.glow }]}>
                      {statusCounts[stat.id]}
                    </Text>
                  </View>
                  <Text style={styles.glassStatLabel}>{stat.label}</Text>
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </LinearGradient>

        {/* Floating Search Bar + Custom Filter Button */}
        <View style={styles.floatingSearchWrap}>
          <View style={styles.searchRow}>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={19} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by vehicle, zone or ID..."
                placeholderTextColor={colors.textSubtle}
                style={styles.searchInput}
              />
              {query.length > 0 ? (
                <Pressable hitSlop={10} onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={19} color={colors.textSubtle} />
                </Pressable>
              ) : (
                <View style={styles.searchShortcutBadge}>
                  <Ionicons name="sparkles-outline" size={13} color={BRAND_VIOLET} />
                </View>
              )}
            </View>

            {/* Filter & Sort Button Beside Search Bar */}
            <Pressable
              style={[
                styles.filterBtn,
                hasActiveCustomFilter && styles.filterBtnActive,
              ]}
              onPress={() => setFilterModalOpen(true)}
            >
              <Ionicons
                name={hasActiveCustomFilter ? 'funnel' : 'funnel-outline'}
                size={19}
                color={hasActiveCustomFilter ? colors.white : BRAND_PURPLE_ACCENT}
              />
              {hasActiveCustomFilter && (
                <View style={styles.filterActiveBadge}>
                  <Text style={styles.filterActiveBadgeText}>{activeFilterCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      {/* Scrollable Rides List - Pull to refresh happens directly below the fixed search bar */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: 8, paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={BRAND_VIOLET}
            colors={[BRAND_VIOLET, BRAND_PURPLE]}
            progressBackgroundColor={colors.white}
          />
        }
      >
        <View style={styles.bodyContainer}>
          {/* Filter Segmented Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {FILTERS.map((item) => {
              const active = filter === item.id;
              const count = countFor(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Ionicons
                    name={item.icon}
                    size={15}
                    color={active ? colors.white : STATUS_THEME[item.id]?.dot || colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                  <View
                    style={[
                      styles.filterBadge,
                      active && styles.filterBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterBadgeText,
                        active && styles.filterBadgeTextActive,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Section Header */}
          <View style={styles.listHeaderRow}>
            <Text style={styles.listSectionTitle}>
              {filter === 'all'
                ? 'Recent Activity'
                : `${FILTERS.find((f) => f.id === filter)?.label || 'Filtered'} Rides`}
            </Text>
            {(filter !== 'all' || query.length > 0) && (
              <Pressable onPress={reset} hitSlop={8}>
                <Text style={styles.clearFilterLink}>Reset filters</Text>
              </Pressable>
            )}
          </View>

          {/* Ride Cards List */}
          <View style={styles.ridesList}>
            {visible.length > 0 ? (
              visible.map((ride, index) => {
                const theme = STATUS_THEME[ride.status] || STATUS_THEME.completed;

                return (
                  <Animated.View
                    key={ride.id}
                    entering={cardEnter(index)}
                    style={styles.rideCardOuter}
                  >
                    <Pressable
                      onPress={() => onOpenRide?.(ride)}
                      style={({ pressed }) => [
                        styles.rideCard,
                        pressed && styles.rideCardPressed,
                      ]}
                    >
                      {/* Top Strip: Booking ID + Plan Pill + Status Pill */}
                      <View style={styles.cardMetaTopRow}>
                        <View style={styles.bookingIdWrap}>
                          <Text style={styles.bookingIdText}>#{ride.id}</Text>
                          <View style={styles.metaDot} />
                          <Text style={styles.planTypeText}>{ride.plan}</Text>
                        </View>

                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: theme.bg, borderColor: theme.border },
                          ]}
                        >
                          <View
                            style={[styles.statusBadgeDot, { backgroundColor: theme.dot }]}
                          />
                          <Text style={[styles.statusBadgeText, { color: theme.text }]}>
                            {ride.statusLabel}
                          </Text>
                        </View>
                      </View>

                      {/* Main Vehicle Showcase Row */}
                      <View style={styles.vehicleRow}>
                        <View style={[styles.vehicleThumbBox, { backgroundColor: ride.tint }]}>
                          <Image
                            source={ride.image}
                            style={styles.vehicleThumbImg}
                            contentFit="contain"
                          />
                        </View>

                        <View style={styles.vehicleTitleCol}>
                          <Text style={styles.vehicleName} numberOfLines={1}>
                            {ride.vehicle}
                          </Text>
                          <Text style={styles.vehicleTagline} numberOfLines={1}>
                            {ride.line}
                          </Text>

                          {/* Mini Telemetry Specs */}
                          <View style={styles.telemetryPillsRow}>
                            <View style={styles.telemetryChip}>
                              <Ionicons name="time-outline" size={12} color={colors.textMuted} />
                              <Text style={styles.telemetryChipText}>{ride.span}</Text>
                            </View>
                            {ride.distance ? (
                              <View style={styles.telemetryChip}>
                                <Ionicons name="navigate-outline" size={12} color={colors.textMuted} />
                                <Text style={styles.telemetryChipText}>{ride.distance}</Text>
                              </View>
                            ) : null}
                            {ride.battery ? (
                              <View style={styles.telemetryChip}>
                                <Ionicons name="battery-charging-outline" size={12} color={colors.success} />
                                <Text style={[styles.telemetryChipText, { color: colors.successStrong }]}>
                                  {ride.battery}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      {/* Route Box with Timestamps */}
                      <View style={styles.routeContainer}>
                        {/* Pickup Row */}
                        <View style={styles.routeStopRow}>
                          <View style={styles.routeNodeCol}>
                            <View style={styles.pickupDot} />
                            <View style={styles.routeVerticalLine} />
                          </View>
                          <View style={styles.routeStopContent}>
                            <View style={styles.routeStopTop}>
                              <Text style={styles.routeZoneLabel}>PICKUP</Text>
                              <Text style={styles.routeTimeText}>{ride.pickupWhen}</Text>
                            </View>
                            <Text style={styles.routeZoneName} numberOfLines={1}>
                              {ride.pickup}
                            </Text>
                          </View>
                        </View>

                        {/* Dropoff Row */}
                        <View style={styles.routeStopRow}>
                          <View style={styles.routeNodeCol}>
                            <View style={styles.dropSquare} />
                          </View>
                          <View style={[styles.routeStopContent, { paddingBottom: 0 }]}>
                            <View style={styles.routeStopTop}>
                              <Text style={styles.routeZoneLabel}>DROP-OFF</Text>
                              <Text style={styles.routeTimeText}>{ride.dropWhen}</Text>
                            </View>
                            <Text style={styles.routeZoneName} numberOfLines={1}>
                              {ride.drop}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {ride.status === 'upcoming' && (
                        <View style={styles.kycPendingBanner}>
                          <Ionicons name="shield-checkmark" size={13} color={colors.accent} />
                          <Text style={styles.kycPendingBannerText}>
                            Physical KYC & Vehicle Handover Pending at Station
                          </Text>
                        </View>
                      )}

                      {ride.status === 'ongoing' && (
                        <View style={styles.activeRideOngoingBanner}>
                          <View style={styles.activeRideOngoingLeft}>
                            <View style={styles.livePulsePill}>
                              <View style={styles.livePulseDot} />
                              <Text style={styles.livePulseText}>LIVE RIDE</Text>
                            </View>
                            <Text style={styles.activeRidePlateText} numberOfLines={1}>
                              {ride.vehicleNumber ? `Plate: ${ride.vehicleNumber}` : 'Assigned Scooter'}
                              {ride.batteryId ? ` · Batt: ${ride.batteryId}` : ''}
                            </Text>
                          </View>
                          <View style={styles.activeRideOpenBtn}>
                            <Text style={styles.activeRideOpenBtnText}>Resume Ride</Text>
                            <Ionicons name="arrow-forward" size={13} color={colors.white} />
                          </View>
                        </View>
                      )}

                      {/* Dashed Ticket Divider */}
                      <View style={styles.ticketDividerRow}>
                        <View style={styles.ticketCutoutLeft} />
                        <View style={styles.ticketDashedLine} />
                        <View style={styles.ticketCutoutRight} />
                      </View>

                      {/* Card Footer: Payment & Deposit Status + Total Fare */}
                      <View style={styles.cardFooter}>
                        <View style={styles.footerLeftCol}>
                          {ride.method ? (
                            <View style={styles.paymentMethodBadge}>
                              <Ionicons name="card-outline" size={13} color={colors.textBody} />
                              <Text style={styles.paymentMethodText}>{ride.method}</Text>
                            </View>
                          ) : null}
                          <View
                            style={[
                              styles.depositBadge,
                              ride.depositBack
                                ? styles.depositBadgeReturned
                                : styles.depositBadgeHeld,
                            ]}
                          >
                            <Ionicons
                              name={ride.depositBack ? 'shield-checkmark-outline' : 'lock-closed-outline'}
                              size={12}
                              color={ride.depositBack ? colors.successStrong : colors.warningStrong}
                            />
                            <Text
                              style={[
                                styles.depositBadgeText,
                                { color: ride.depositBack ? colors.successStrong : colors.warningStrong },
                              ]}
                            >
                              {ride.depositBack
                                ? 'Deposit Refunded'
                                : `₹${ride.deposit} Deposit`}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.footerRightCol}>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.fareLabel}>Total Bill</Text>
                            <Text style={styles.fareAmount}>₹{ride.fare}</Text>
                          </View>
                          <View style={styles.cardArrowCircle}>
                            <Ionicons name="chevron-forward" size={16} color={BRAND_PURPLE_ACCENT} />
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  </Animated.View>
                );
              })
            ) : (
              loadState.status === 'loading' ? (
                <Loading label="Loading your rides…" />
              ) : loadState.status === 'error' ? (
                <StateView
                  tone="error"
                  icon="cloud-offline-outline"
                  title="Couldn't load rides"
                  message={loadState.error}
                  action="Try again"
                  onAction={() => { setLoadState({ status: 'loading', error: '' }); fetchRides(); }}
                />
              ) : (
                <Animated.View entering={cardEnter(0)} style={styles.emptyCard}>
                  <Image source={EMPTY_ART} style={styles.emptyArt} contentFit="contain" />
                  <Text style={styles.emptyTitle}>
                    {rides.length ? 'No matching rides' : 'No rides yet'}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {rides.length
                      ? 'Try a different filter or search.'
                      : 'Book your first Evegah ride and it will show up here.'}
                  </Text>
                  <Pressable onPress={rides.length ? reset : onOpenHome} style={styles.resetButton}>
                    <Ionicons name={rides.length ? 'refresh-outline' : 'flash-outline'} size={16} color={colors.white} />
                    <Text style={styles.resetButtonText}>{rides.length ? 'Show all rides' : 'Book a ride'}</Text>
                  </Pressable>
                </Animated.View>
              )
            )}
          </View>
        </View>
      </ScrollView>

      {/* Custom Filter & Sort Modal */}
      <Modal
        visible={filterModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterModalOpen(false)} />
          <View style={[styles.filterSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.filterSheetHeader}>
              <View>
                <Text style={styles.filterSheetTitle}>Filter & Sort Rides</Text>
                <Text style={styles.filterSheetSub}>Order by date, price, or recency</Text>
              </View>
              <Pressable hitSlop={8} onPress={() => setFilterModalOpen(false)}>
                <Ionicons name="close-circle" size={24} color={colors.textSubtle} />
              </Pressable>
            </View>

            <Text style={styles.filterSectionTitle}>SORT ORDER</Text>
            <View style={styles.filterOptionGroup}>
              {[
                { id: 'newest', label: 'Newest First (Default)', icon: 'time-outline' },
                { id: 'oldest', label: 'Oldest First', icon: 'arrow-up-outline' },
                { id: 'fare_high', label: 'Fare: High to Low', icon: 'trending-down-outline' },
                { id: 'fare_low', label: 'Fare: Low to High', icon: 'trending-up-outline' },
              ].map((opt) => (
                <Pressable
                  key={opt.id}
                  style={[styles.filterOptionRow, sortBy === opt.id && styles.filterOptionRowActive]}
                  onPress={() => setSortBy(opt.id)}
                >
                  <Ionicons
                    name={opt.icon}
                    size={16}
                    color={sortBy === opt.id ? BRAND_VIOLET : colors.textMuted}
                  />
                  <Text style={[styles.filterOptionText, sortBy === opt.id && styles.filterOptionTextActive]}>
                    {opt.label}
                  </Text>
                  {sortBy === opt.id && (
                    <Ionicons name="checkmark-circle" size={18} color={BRAND_VIOLET} />
                  )}
                </Pressable>
              ))}
            </View>

            <Text style={styles.filterSectionTitle}>DATE RANGE</Text>
            <View style={styles.filterOptionGrid}>
              {[
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: '7days', label: 'Past 7 Days' },
                { id: '30days', label: 'Past 30 Days' },
              ].map((opt) => (
                <Pressable
                  key={opt.id}
                  style={[styles.filterGridItem, dateFilter === opt.id && styles.filterGridItemActive]}
                  onPress={() => setDateFilter(opt.id)}
                >
                  <Text style={[styles.filterGridText, dateFilter === opt.id && styles.filterGridTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.filterActionsRow}>
              <Pressable
                style={styles.filterResetBtn}
                onPress={() => {
                  setSortBy('newest');
                  setDateFilter('all');
                }}
              >
                <Text style={styles.filterResetBtnText}>Reset</Text>
              </Pressable>
              <Pressable
                style={styles.filterApplyBtn}
                onPress={() => setFilterModalOpen(false)}
              >
                <Text style={styles.filterApplyBtnText}>Apply Filters</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <TabBar active="rides" handlers={{ home: onOpenHome, scan: onOpenScan, wallet: onOpenWallet, profile: onOpenProfile }} />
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
  scrollContent: {
    paddingBottom: 115,
  },

  topOverscrollAnchor: {
    position: 'absolute',
    top: -600,
    left: 0,
    right: 0,
    height: 600,
    backgroundColor: colors.primaryDeep,
  },

  /* Hero Header */
  heroHeader: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
    position: 'relative',
  },
  glowOrbTop: {
    position: 'absolute',
    top: -70,
    left: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
  },
  glowOrbRight: {
    position: 'absolute',
    bottom: -30,
    right: -40,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(168, 85, 247, 0.22)',
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  kickerLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
    marginRight: 6,
  },
  topKicker: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.tintStrong,
    letterSpacing: 1.1,
  },
  latestQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
  },
  latestQuickText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.onPrimarySoft,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  heroTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.5,
    lineHeight: 28,
  },
  heroSubtitle: {
    marginTop: 2,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.74)',
    lineHeight: 19,
  },
  heroScooter: {
    width: 72,
    height: 56,
    marginRight: -10,
  },

  /* Glass Summary Telemetry Bar */
  glassSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  glassStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  glassStatValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  glassStatValue: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.white,
  },
  glassStatDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  glassStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
  },
  glassStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },

  /* Pinned Fixed Header Area */
  fixedHeaderArea: {
    zIndex: 20,
    backgroundColor: colors.surfaceMuted,
  },

  /* Floating Search Bar + Filter Button */
  floatingSearchWrap: {
    paddingHorizontal: 16,
    marginTop: -24,
    zIndex: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 18,
    paddingHorizontal: 14,
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 5,
  },
  filterBtn: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 5,
    position: 'relative',
  },
  filterBtnActive: {
    backgroundColor: BRAND_VIOLET,
    borderColor: BRAND_VIOLET,
  },
  filterActiveBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.danger,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  filterActiveBadgeText: {
    color: colors.white,
    fontSize: 9.5,
    fontWeight: '900',
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.text,
  },
  searchShortcutBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Custom Filter Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  filterSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 20,
  },
  filterSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceAlt,
  },
  filterSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  filterSheetSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  filterSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 16,
    marginBottom: 8,
  },
  filterOptionGroup: {
    gap: 6,
  },
  filterOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  filterOptionRowActive: {
    backgroundColor: colors.tint,
    borderColor: colors.tintBorder,
  },
  filterOptionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterOptionTextActive: {
    fontWeight: '800',
    color: BRAND_VIOLET,
  },
  filterOptionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterGridItem: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterGridItemActive: {
    backgroundColor: BRAND_VIOLET,
    borderColor: BRAND_VIOLET,
  },
  filterGridText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textBody,
  },
  filterGridTextActive: {
    color: colors.white,
    fontWeight: '800',
  },
  filterActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
  },
  filterResetBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterResetBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textBody,
  },
  filterApplyBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: BRAND_VIOLET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterApplyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },

  /* Body Container */
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },

  /* Filter Pills */
  filterScroll: {
    gap: 8,
    paddingBottom: 18,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: BRAND_PURPLE,
    borderColor: BRAND_PURPLE,
    shadowColor: BRAND_PURPLE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textBody,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  filterBadge: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
  },
  filterBadgeTextActive: {
    color: colors.white,
  },

  /* List Section Header */
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textStrong,
    letterSpacing: -0.2,
  },
  clearFilterLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: BRAND_VIOLET,
  },

  /* Ride Cards */
  ridesList: {
    gap: 16,
  },
  rideCardOuter: {
    borderRadius: 24,
  },
  rideCard: {
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    overflow: 'hidden',
  },
  rideCardPressed: {
    opacity: 0.95,
    transform: [{ scale: 0.992 }],
  },

  /* Card Top Meta Row */
  cardMetaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  bookingIdWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookingIdText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.4,
  },
  metaDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginHorizontal: 7,
  },
  planTypeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND_VIOLET,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },

  /* Vehicle Showcase Row */
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  vehicleThumbBox: {
    width: 74,
    height: 74,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  vehicleThumbImg: {
    width: 64,
    height: 56,
  },
  vehicleTitleCol: {
    flex: 1,
  },
  vehicleName: {
    fontSize: 17.5,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.2,
  },
  vehicleTagline: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 1,
    marginBottom: 8,
  },
  telemetryPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  telemetryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  telemetryChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textBody,
  },

  /* Route Container */
  routeContainer: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
  },
  routeStopRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  routeNodeCol: {
    width: 18,
    alignItems: 'center',
    marginRight: 8,
    paddingTop: 3,
  },
  pickupDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: BRAND_VIOLET,
  },
  routeVerticalLine: {
    width: 1.5,
    flex: 1,
    backgroundColor: colors.tintBorder,
    marginVertical: 3,
  },
  dropSquare: {
    width: 9,
    height: 9,
    borderRadius: 2.5,
    borderWidth: 2,
    borderColor: colors.text,
    backgroundColor: colors.white,
  },
  routeStopContent: {
    flex: 1,
    paddingBottom: 10,
  },
  routeStopTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 1,
  },
  routeZoneLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSubtle,
    letterSpacing: 0.6,
  },
  routeTimeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  kycPendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.tintBorder,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  kycPendingBannerText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.accent,
    flex: 1,
  },

  /* Ticket Cutout Divider */
  ticketDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    marginHorizontal: -16,
  },
  ticketCutoutLeft: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.background,
    marginLeft: -8,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  ticketDashedLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    marginHorizontal: 8,
  },
  ticketCutoutRight: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.background,
    marginRight: -8,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },

  /* Card Footer */
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  paymentMethodText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textBody,
  },
  depositBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  depositBadgeReturned: {
    backgroundColor: '#DCFCE7',
  },
  depositBadgeHeld: {
    backgroundColor: colors.warningBg,
  },
  depositBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footerRightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fareLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSubtle,
    textTransform: 'uppercase',
  },
  fareAmount: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.text,
  },
  cardArrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty State */
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  emptyArt: {
    width: 240,
    height: 180,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  emptySubtitle: {
    marginTop: 6,
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  resetButton: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND_PURPLE_ACCENT,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 16,
  },
  resetButtonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '800',
  },

  /* Bottom Navigation Dock */
  tabBarWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 26,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  activeTabIndicator: {
    position: 'absolute',
    top: -8,
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: BRAND_PURPLE_ACCENT,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSubtle,
    marginTop: 3,
  },
  tabLabelActive: {
    color: BRAND_PURPLE_ACCENT,
    fontWeight: '800',
  },
  scanTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFloatingBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    borderWidth: 3,
    borderColor: colors.white,
    shadowColor: BRAND_PURPLE_ACCENT,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  scanTabLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textBody,
    marginTop: 3,
  },

  /* Active Ongoing Ride Banner in Card */
  activeRideOngoingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.successBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.successBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  activeRideOngoingLeft: {
    flex: 1,
    marginRight: 8,
  },
  livePulsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.successBright,
  },
  livePulseText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.success,
    letterSpacing: 0.5,
  },
  activeRidePlateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  activeRideOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.success,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  activeRideOpenBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
});