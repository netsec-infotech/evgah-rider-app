import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import LoginScreen from './screens/LoginScreen';
import OtpScreen from './screens/OtpScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import HomeScreen from './screens/HomeScreen';
import LocationScreen from './screens/LocationScreen';
import MyRidesScreen from './screens/MyRidesScreen';
import RideDetailScreen from './screens/RideDetailScreen';
import ScanScreen from './screens/ScanScreen';
import UnlockingScreen from './screens/UnlockingScreen';
import BluetoothScreen from './screens/BluetoothScreen';
import ProfileScreen from './screens/ProfileScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import KycScreen from './screens/KycScreen';
import ReferScreen from './screens/ReferScreen';
import OffersScreen from './screens/OffersScreen';
import HelpScreen from './screens/HelpScreen';
import PreferencesScreen from './screens/PreferencesScreen';
import AboutScreen from './screens/AboutScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import TransactionScreen from './screens/TransactionScreen';
import SecurityScreen from './screens/SecurityScreen';
import SplashScreen from './screens/SplashScreen';
import WalletScreen from './screens/WalletScreen';
import VehicleDetailsScreen from './screens/VehicleDetailsScreen';
import VehicleListScreen from './screens/VehicleListScreen';
import RentScreen from './screens/RentScreen';
import PayScreen from './screens/PayScreen';
import BookingConfirmedScreen from './screens/BookingConfirmedScreen';
import RideScreen from './screens/RideScreen';
import EndRideScreen from './screens/EndRideScreen';
import WalletIntro from './components/WalletIntro';
import { initialBooking } from './components/BookingCalendar';
import { alignTripWithPlan, buildTrip } from './utils/booking';
import { isKycVerified } from './utils/kyc';
import { rideReceiptRef } from './utils/receipt';
import { colors } from './theme';
import { preserveZoneOnBooking } from './utils/flexiAddressUtils';
import { clearRideStart, parseRideStart } from './utils/rideClock';
import {
  apiGet,
  apiPost,
  last10,
  getAuthToken,
  getStoredRider,
  setStoredRider,
  clearAuthSession,
  prefetchInitialData,
  sendRiderOtp,
  hasSeenOnboarding,
  setHasSeenOnboarding,
  hasSeenWalletIntro,
  setHasSeenWalletIntro,
  onSessionExpired,
} from './services/api';

const APP_FONTS = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  Caveat_700Bold,
};

const kycFromStatus = (status) => {
  const done = isKycVerified(status);
  return { selfie: done, front: done, back: done, status: status || '' };
};

export default function App() {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const [screen, setScreen] = useState('splash');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(null);
  const postedBookingsRef = useRef(new Set());
  const [loginReturnTo, setLoginReturnTo] = useState('home');
  const [phone, setPhone] = useState('');
  const [locationOpen, setLocationOpen] = useState(false);
  const [selectedZone, setSelectedZone] = useState(null);
  const [calendarTriggerTick, setCalendarTriggerTick] = useState(0);
  const [walletIntro, setWalletIntro] = useState(false);
  const [walletIntroSeen, setWalletIntroSeen] = useState(false);
  const [vehicle, setVehicle] = useState(null);
  const [vehicleFrom, setVehicleFrom] = useState('home');
  const [rentFrom, setRentFrom] = useState('home');
  const [vehicleListFrom, setVehicleListFrom] = useState('rent');
  const [payBackTo, setPayBackTo] = useState('vehicle');
  const [trip, setTrip] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [rideSummary, setRideSummary] = useState(null);
  const [pastRide, setPastRide] = useState(null);
  const [rideFrom, setRideFrom] = useState('booked');
  const [unlockFrom, setUnlockFrom] = useState('scan');
  const [unlockScooter, setUnlockScooter] = useState(null);
  const [profile, setProfile] = useState({
    name: '',
    phone: '',
    gender: 'Other',
    dob: '',
    address: '',
    aadhaar: '',
    avatarIndex: 0,
  });
  const [editProfileFrom, setEditProfileFrom] = useState('profile');
  const [kyc, setKyc] = useState({ selfie: false, front: false, back: false });
  const [offersFrom, setOffersFrom] = useState('profile');
  const [helpFrom, setHelpFrom] = useState('profile');
  const [kycFrom, setKycFrom] = useState('profile');
  const [prefs, setPrefs] = useState({ push: true, email: false });
  const [tx, setTx] = useState(null);
  const [notes, setNotes] = useState([]);

  const navigateProtected = (targetScreen) => {
    if (!isLoggedIn) {
      setLoginReturnTo(targetScreen);
      setScreen('login');
      return;
    }
    setScreen(targetScreen);
  };

  useEffect(() => {
    hasSeenWalletIntro().then((seen) => {
      if (seen) setWalletIntroSeen(true);
    });
  }, []);

  const openWallet = () => {
    if (!isLoggedIn) {
      setLoginReturnTo('wallet');
      setScreen('login');
      return;
    }
    if (walletIntro || screen === 'wallet') return;
    if (walletIntroSeen) {
      setScreen('wallet');
      return;
    }
    setWalletIntro(true);
  };

  // Route Protection: If logged out and routing to my ride, scan, wallet or profile, force login
  useEffect(() => {
    if (!isLoggedIn) {
      const protectedScreens = ['rides', 'scan', 'wallet', 'profile', 'editProfile', 'myRides'];
      if (protectedScreens.includes(screen)) {
        setLoginReturnTo(screen);
        setScreen('login');
      }
    }
  }, [isLoggedIn, screen]);

  useEffect(() => {
    prefetchInitialData();
    async function restoreSession() {
      try {
        const token = await getAuthToken();
        const storedRider = await getStoredRider();
        if (token && storedRider) {
          setIsLoggedIn(true);
          setPhone(storedRider.mobile || '');
          setProfile((cur) => ({
            ...cur,
            name: storedRider.rider_name || storedRider.name || cur.name,
            phone: storedRider.mobile || cur.phone,
            email: storedRider.email || cur.email || '',
            drivingLicense: storedRider.dl_number || storedRider.drivingLicense || cur.drivingLicense || '',
            gender: storedRider.gender || cur.gender,
            dob: storedRider.date_of_birth || cur.dob,
            address: storedRider.address || storedRider.present_address || cur.address,
            aadhaar: storedRider.aadhaar || cur.aadhaar || '',
            avatar: storedRider.avatar || storedRider.avatar_url || cur.avatar || '',
          }));
          setKyc(kycFromStatus(storedRider.kyc_status));
          const restoredName = (storedRider.rider_name || storedRider.name || '').trim().toLowerCase();
          if (!restoredName || restoredName === 'evegah rider' || restoredName === 'rider' || !storedRider.address) {
            setEditProfileFrom('home');
            setScreen('editProfile');
          }
        }
      } catch (err) {
        console.warn('Session restore error:', err);
      }
    }
    restoreSession();
  }, []);

  const handleLogout = async () => {
    try {
      await clearAuthSession();
    } catch (_) {}
    setIsLoggedIn(false);
    setPhone('');
    setProfile({
      name: '',
      phone: '',
      gender: 'Other',
      dob: '',
      address: '',
      aadhaar: '',
      avatar: '',
      avatarIndex: 0,
    });
    setKyc({ selfie: false, front: false, back: false });
    setPendingBooking(null);
    setReceipt(null);
    setTrip(null);
    setNotes([]);
    setLoginReturnTo('home');
    setScreen('home');
  };

  useEffect(() => onSessionExpired(() => {
    setIsLoggedIn(false);
    setKyc(kycFromStatus(''));
    setReceipt(null);
    setLoginReturnTo('home');
    setScreen('login');
  }), []);

  const openHelp = (from) => {
    setHelpFrom(from);
    setScreen('help');
  };

  const tripForZone = (zone, current) => {
    if (!zone) return current;
    const base = current?.pickupAt ? current : buildTrip(zone, initialBooking(zone));
    return base;
  };

  
  const openActiveRide = (item) => {
    const raw = item.raw || item;
    const toMs = (value) => {
      const ms = value ? new Date(value).getTime() : NaN;
      return Number.isFinite(ms) ? ms : null;
    };
    const scheduledPickupAt =
      toMs(raw.pickup_datetime) || toMs(raw.start_datetime) || toMs(raw.rental_start_date);
    const scheduledDropAt =
      toMs(raw.drop_datetime) || toMs(raw.end_datetime) || toMs(raw.return_date);
    const activeVehicle = {
      name: item.vehicle || item.vehicle_model || item.evegah_model_name || 'Evegah City',
      code: item.vehicleNumber || item.vehicle_number || item.vehicle_id || 'EV-450X-101',
      regNo: item.vehicleNumber || item.vehicle_number || item.vehicle_id || 'EV-450X-101',
      battery_pct: item.batteryPct || (item.battery ? parseInt(item.battery) : 88),
      battery_id: item.batteryId || item.battery_id || 'BAT-450X-101',
      Zone: item.pickup || 'Gotri Zone',
      zone: item.pickup || 'Gotri Zone',
    };
    const activeTrip = {
      pickupName: item.pickup || 'Gotri Zone',
      dropName: item.drop || 'Gotri Zone',
      pickupAt: scheduledPickupAt || Date.now(),
      dropAt: scheduledDropAt || (scheduledPickupAt || Date.now()) + 24 * 3600 * 1000,
      rideStartAt: parseRideStart(raw),
      packageId: item.plan || item.package_type || 'Daily',
      durationText: item.span || '24 hrs',
      battery_id: item.batteryId || item.battery_id,
    };
    const activeReceipt = {
      bookingId: item.id || item.reservation_id || `EVG${Date.now().toString().slice(-6)}`,
      receiptRef: item.receiptRef || rideReceiptRef(raw, raw.id),
      fare: item.fare || 199,
      deposit: item.deposit || 250,
      total: (item.fare || 199) + (item.deposit || 250),
      vehicle_number: item.vehicleNumber || item.vehicle_number || item.vehicle_id,
      battery_id: item.batteryId || item.battery_id,
      paid: true,
    };
    setVehicle(activeVehicle);
    setTrip(activeTrip);
    setReceipt(activeReceipt);
    setRideFrom('rides');
    setScreen('ride');
  };

  const home = (
    <HomeScreen
      selectedZone={selectedZone}
      calendarTriggerTick={calendarTriggerTick}
      focused={!locationOpen && !walletIntro}
      onSelectZone={setSelectedZone}
      onOpenLocation={() => setLocationOpen(true)}
      onOpenMyRide={() => navigateProtected('rides')}
      onOpenScan={() => navigateProtected('scan')}
      onOpenProfile={() => navigateProtected('profile')}
      onOpenWallet={openWallet}
      onOpenHelp={() => openHelp('home')}
      onLogin={() => {
        setLoginReturnTo('home');
        setScreen('login');
      }}
      onOpenVehicleList={(tripPayload) => {
        setTrip(tripForZone(selectedZone, tripPayload));
        setVehicleListFrom('home');
        setScreen('vehicleList');
      }}
      onSearchVehicles={(tripPayload) => {
        setTrip(tripPayload);
        setVehicleListFrom('home');
        setScreen('vehicleList');
      }}
      onOpenVehicle={(next, tripPayload) => {
        setVehicle(next);
        setTrip(tripForZone(selectedZone, tripPayload));
        setVehicleFrom('home');
        setScreen('vehicle');
      }}
      onOpenRent={(nextVehicle, initialTrip) => {
        if (nextVehicle) setVehicle(nextVehicle);
        if (initialTrip) setTrip(initialTrip);
        setRentFrom('home');
        setScreen('rent');
      }}
      onOpenNotifications={() => setScreen('notifications')}
      hasUnread={notes.some((item) => !item.read)}
    />
  );

  if (!fontsLoaded && fontError == null) return <View style={styles.stage} />;

  return (
    <SafeAreaProvider>
      <View style={styles.stage}>
      {screen === 'splash' ? (
        <SplashScreen
          onFinish={async () => {
            const seen = await hasSeenOnboarding();
            if (!seen) {
              setHasSeenOnboarding();
              setScreen('onboarding');
            } else {
              setScreen((cur) => (cur === 'splash' ? 'home' : cur));
            }
          }}
        />
      ) : screen === 'onboarding' ? (
        <OnboardingScreen
          onFinish={() => {
            setHasSeenOnboarding();
            setScreen('home');
          }}
        />
      ) : screen === 'rent' || screen === 'pay' || screen === 'booked' || screen === 'ride' || screen === 'ended' ? (
        <View style={styles.stage}>
          {screen === 'ride' || screen === 'ended' ? null : (
            <RentScreen
              selectedZone={selectedZone}
              focused={screen === 'rent'}
              onSelectZone={setSelectedZone}
              onNavigate={(target) => {
                if (target === 'wallet') openWallet();
                else if (target === 'help') openHelp('rent');
                else setScreen('home');
              }}
              onBack={() => setScreen(screen === 'pay' ? payBackTo : rentFrom || 'home')}
              onContinue={(next) => {
                setTrip(next);
                setVehicleListFrom('rent');
                setScreen('vehicleList');
              }}
            />
          )}
          {screen === 'pay' || screen === 'booked' ? (
            <View style={styles.cover}>
              <PayScreen
                vehicle={vehicle}
                trip={trip}
                riderProfile={profile}
                onBack={() => setScreen(payBackTo)}
                onPay={async (next) => {
                  const bookingId = next.txnid || `EVG${Date.now().toString().slice(-8)}`;
                  if (postedBookingsRef.current.has(bookingId)) return;
                  postedBookingsRef.current.add(bookingId);
                  const receiptData = { ...next, bookingId, syncState: 'pending' };
                  setReceipt(receiptData);
                  const settle = (patch) => setReceipt((cur) => (cur?.bookingId === bookingId ? { ...cur, ...patch } : cur));
                  setScreen('booked');

                  // Post reservation asynchronously to PostgreSQL backend
                  try {
                    const pad = (n) => String(n).padStart(2, '0');
                    const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
                    const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
                    const toDate = (v) => {
                      const d = v ? new Date(v) : null;
                      return d && !Number.isNaN(d.getTime()) ? d : null;
                    };
                    const pickupAt = toDate(trip?.pickupAt) || toDate(trip?.pickupDate) || new Date();
                    const dropAt = toDate(trip?.dropAt) || toDate(trip?.dropDate) || new Date(pickupAt.getTime() + 24 * 3600 * 1000);
                    const pDateStr = localDate(pickupAt);
                    const dDateStr = localDate(dropAt);
                    const pTimeStr = localTime(pickupAt);
                    const dTimeStr = localTime(dropAt);
                    const pAtIso = pickupAt.toISOString();
                    const dAtIso = dropAt.toISOString();
                    const flexiOn = Boolean(trip?.flexiEnabled ?? vehicle?.flexiEnabled);
                    const flexiPickup = flexiOn ? (trip?.flexiPickupAddress || vehicle?.flexiPickupAddress || '') : '';
                    const flexiDrop = flexiOn ? (trip?.flexiDropAddress || vehicle?.flexiDropAddress || flexiPickup) : '';

                    const created = await apiPost('/reservations', {
                      customer_name: profile.name || 'Evegah Rider',
                      mobile: profile.phone || phone,
                      reservation_date: pDateStr,
                      reservation_time: pTimeStr,
                      pickup_date: pDateStr,
                      pickup_time: pTimeStr,
                      drop_date: dDateStr,
                      drop_time: dTimeStr,
                      pickup_datetime: pAtIso,
                      drop_datetime: dAtIso,
                      start_datetime: pAtIso,
                      end_datetime: dAtIso,
                      package_type: trip?.packageId ? `${trip.packageId.charAt(0).toUpperCase() + trip.packageId.slice(1)} Pass` : 'Daily Pass',
                      vehicle_category: vehicle?.category || vehicle?.tag || 'E-Scooter',
                      vehicle_model: vehicle?.name || 'Evegah City',
                      evegah_model_name: vehicle?.name || 'Evegah City',
                      fare: next.fare || 0,
                      deposit: next.deposit || 0,
                      total_payable: next.total || 0,
                      payment_mode: 'PayU',
                      payment_status: 'Paid',
                      transaction_id: next.txnid || next.payu_id || null,
                      pickup_zone: trip?.pickupName || selectedZone?.name || vehicle?.zone || '',
                      drop_zone: trip?.dropName || selectedZone?.name || vehicle?.zone || '',
                      flexi_enabled: flexiOn,
                      pickup_address: flexiPickup || null,
                      drop_address: flexiDrop || null,
                      coupon_code: next.appliedCode || null,
                      discount: next.discount || 0,
                      delivery_charge: next.flexiDeliveryCharge || 0,
                      delivery_distance_km: next.totalDeliveryKm || 0,
                      booking_source: 'Rider App (PayU Gateway)',
                    });
                    const reservationId = created?.data?.reservation_id || created?.reservation_id || created?.data?.id;
                    settle(reservationId
                      ? { syncState: 'done', reservationId: String(reservationId), receiptRef: { id: String(reservationId), source: 'reservation' } }
                      : { syncState: 'failed', receiptRef: next.txnid ? { id: next.txnid, source: 'payu' } : null });
                  } catch (e) {
                    console.warn('Backend reservation sync notice:', e.message);
                    settle({ syncState: 'failed', receiptRef: next.txnid ? { id: next.txnid, source: 'payu' } : null });
                  }
                }}
              />
            </View>
          ) : null}
          {screen === 'booked' ? (
            <View style={styles.booked}>
              <BookingConfirmedScreen
                vehicle={vehicle}
                trip={trip}
                receipt={receipt}
                onBack={() => setScreen('rides')}
                onStart={() => {
                  setScreen('rides');
                }}
              />
            </View>
          ) : null}
          {screen === 'ride' || screen === 'ended' ? (
            <View style={styles.ride}>
              <RideScreen
                vehicle={vehicle}
                trip={trip}
                receipt={receipt}
                onBack={() => setScreen(rideFrom)}
                onExtendRide={({ addedPrice, newDropAt }) => {
                  setTrip((prev) =>
                    prev ? { ...prev, dropAt: newDropAt } : prev,
                  );
                  setReceipt((prev) =>
                    prev
                      ? { ...prev, total: (prev.total || 0) + (addedPrice || 0) }
                      : prev,
                  );
                }}
                onEnd={(summary) => {
                  clearRideStart(receipt?.bookingId);
                  setRideSummary(summary);
                  setScreen('ended');
                }}
              />
            </View>
          ) : null}
          {screen === 'ended' ? (
            <View style={styles.ended}>
              <EndRideScreen
                vehicle={vehicle}
                trip={trip}
                receipt={receipt}
                summary={rideSummary}
                onDone={() => setScreen('home')}
              />
            </View>
          ) : null}
        </View>
      ) : screen === 'vehicleList' ? (
        <View style={styles.stage}>
          <VehicleListScreen
            trip={trip}
            selectedZone={selectedZone}
            onBack={() => setScreen(vehicleListFrom || 'home')}
            onOpenLocation={() => setLocationOpen(true)}
            onLogin={() => {
              setLoginReturnTo('vehicleList');
              setScreen('login');
            }}
            onSelectVehicle={(next) => {
              setVehicle(next);
              setVehicleFrom('vehicleList');
              setScreen('vehicle');
            }}
          />
          <Modal
            visible={locationOpen}
            animationType="slide"
            presentationStyle="fullScreen"
            statusBarTranslucent
            onRequestClose={() => setLocationOpen(false)}
          >
            <LocationScreen
              selectedZone={selectedZone}
              onBack={() => setLocationOpen(false)}
              onSelectZone={(zone) => {
                setSelectedZone(zone);
                setTrip((cur) => {
                  if (!cur?.pickupAt) return buildTrip(zone, initialBooking(zone));
                  const fresh = buildTrip(zone, { pickupAt: cur.pickupAt, dropAt: cur.dropAt, option: initialBooking(zone).option, flexiEnabled: cur.flexiEnabled });
                  return fresh;
                });
                setLocationOpen(false);
              }}
            />
          </Modal>
        </View>
      ) : screen === 'vehicle' ? (
        <VehicleDetailsScreen
          vehicle={vehicle}
          trip={trip}
          selectedZone={selectedZone}
          onBack={() => setScreen(vehicleFrom || 'vehicleList')}
          onBook={(flexiData) => {
            let nextVehicle = vehicle;
            let nextTrip = trip;
            if (flexiData && typeof flexiData === 'object') {
              nextVehicle = { ...(vehicle || {}), ...flexiData };
              setVehicle(nextVehicle);
              const planned = alignTripWithPlan(tripForZone(selectedZone, trip), nextVehicle);
              nextTrip = flexiData.flexiEnabled
                ? preserveZoneOnBooking(planned, selectedZone, flexiData)
                : planned && {
                    ...planned,
                    flexiEnabled: false,
                    deliveryAnywhere: false,
                    flexiPickupAddress: '',
                    flexiDropAddress: '',
                    deliveryAddress: '',
                    returnAddress: '',
                    pickupKm: 0,
                    dropKm: 0,
                    pickupDeliveryCharge: 0,
                    dropDeliveryCharge: 0,
                    flexiDeliveryCharge: 0,
                    totalDeliveryKm: 0,
                  };
              setTrip(nextTrip);
            }
            if (!isLoggedIn) {
              setPendingBooking({
                vehicle: nextVehicle,
                trip: nextTrip,
                target: 'pay',
              });
              setLoginReturnTo('vehicle');
              setScreen('login');
              return;
            }
            setPayBackTo('vehicle');
            setScreen('pay');
          }}
        />
      ) : screen === 'security' ? (
        <SecurityScreen
          phone={profile.phone}
          onBack={() => setScreen('profile')}
          onLogout={handleLogout}
        />
      ) : screen === 'transaction' ? (
        <TransactionScreen tx={tx} onBack={() => setScreen('wallet')} />
      ) : screen === 'wallet' ? (
        <WalletScreen
          enterCards={false}
          onOpenHome={() => setScreen('home')}
          onOpenMyRide={() => navigateProtected('rides')}
          onOpenScan={() => navigateProtected('scan')}
          onOpenProfile={() => navigateProtected('profile')}
          onOffers={() => {
            setOffersFrom('wallet');
            setScreen('offers');
          }}
          onOpenTx={(item) => {
            setTx(item);
            setScreen('transaction');
          }}
          phone={profile.phone || phone}
          name={profile.name}
        />
      ) : screen === 'notifications' ? (
        <NotificationsScreen
          notes={notes}
          phone={profile.phone}
          onBack={() => setScreen('home')}
          onRead={(id) => setNotes((list) => list.map((item) => (item.id === id ? { ...item, read: true } : item)))}
          onReadAll={() => setNotes((list) => list.map((item) => ({ ...item, read: true })))}
          onUpdateNotes={setNotes}
        />
      ) : screen === 'about' ? (
        <AboutScreen
          phone={profile.phone}
          name={profile.name}
          onBack={() => setScreen('profile')}
          onExplore={() => setScreen('home')}
        />
      ) : screen === 'preferences' ? (
        <PreferencesScreen
          prefs={prefs}
          onChange={setPrefs}
          onBack={() => setScreen('profile')}
        />
      ) : screen === 'help' ? (
        <HelpScreen onBack={() => setScreen(helpFrom)} />
      ) : screen === 'offers' ? (
        <OffersScreen onBack={() => setScreen(offersFrom)} />
      ) : screen === 'refer' ? (
        <ReferScreen
          phone={profile.phone}
          name={profile.name}
          onBack={() => setScreen('profile')}
        />
      ) : screen === 'kyc' ? (
        <KycScreen
          kyc={kyc}
          profile={{ ...profile, phone: profile?.phone || phone }}
          onBack={() => {
            if (pendingBooking) {
              const pb = pendingBooking;
              setPendingBooking(null);
              if (pb.vehicle) setVehicle(pb.vehicle);
              if (pb.trip) setTrip(pb.trip);
              setPayBackTo('vehicle');
              setScreen(pb.target || 'pay');
            } else {
              setScreen(isLoggedIn ? kycFrom : 'home');
            }
          }}
          onKycComplete={(data) => {
            setKyc(kycFromStatus(data?.kyc_status));
            getStoredRider().then((stored) => stored && setStoredRider({ ...stored, kyc_status: data?.kyc_status })).catch(() => {});
            if (data?.name) {
              setProfile((prev) => ({
                ...prev,
                name: data.name || prev.name,
                dob: data.dob || prev.dob,
                gender: data.gender || prev.gender,
                aadhaar: data.aadhaar || prev.aadhaar,
                address: data.address || prev.address,
                drivingLicense: data.drivingLicense || prev.drivingLicense,
              }));
            }
          }}
        />
      ) : screen === 'editProfile' ? (
        <EditProfileScreen
          profile={profile}
          isMandatory={
            !profile?.name ||
            profile.name.trim().toLowerCase() === 'evegah rider' ||
            profile.name.trim().toLowerCase() === 'rider' ||
            !profile?.address
          }
          onBack={() => {
            if (editProfileFrom === 'pendingBooking' && pendingBooking) {
              const pb = pendingBooking;
              setPendingBooking(null);
              if (pb.vehicle) setVehicle(pb.vehicle);
              if (pb.trip) setTrip(pb.trip);
              setPayBackTo('vehicle');
              setScreen(pb.target || 'pay');
            } else if (editProfileFrom === 'home') {
              setScreen('home');
            } else {
              setScreen('profile');
            }
          }}
          onSave={async (next) => {
            setProfile(next);
            try {
              const stored = await getStoredRider();
              if (stored) {
                await setStoredRider({
                  ...stored,
                  rider_name: next.name,
                  email: next.email,
                  dl_number: next.drivingLicense,
                  gender: next.gender,
                  date_of_birth: next.dob,
                  address: next.address,
                  aadhaar: next.aadhaar,
                  avatar: next.avatar,
                });
              }
            } catch (_) {}
            const profilePayload = {
              rider_name: next.name,
              name: next.name,
              mobile: next.phone || profile.phone || phone,
              phone: next.phone || profile.phone || phone,
              email: next.email,
              dl_number: next.drivingLicense,
              drivingLicense: next.drivingLicense,
              gender: next.gender,
              date_of_birth: next.dob,
              dob: next.dob,
              address: next.address,
              aadhaar: next.aadhaar,
              aadhaar_number: next.aadhaar,
              avatar: next.avatar,
              avatar_url: next.avatar,
            };
            apiPost('/renters/profile', profilePayload).catch(() => {});
            apiPost('/renters', profilePayload).catch(() => {});

            if (editProfileFrom === 'pendingBooking' && pendingBooking) {
              const pb = pendingBooking;
              setPendingBooking(null);
              if (pb.vehicle) setVehicle(pb.vehicle);
              if (pb.trip) setTrip(pb.trip);
              setPayBackTo('vehicle');
              setScreen(pb.target || 'pay');
            } else if (editProfileFrom === 'home') {
              setScreen('home');
            } else {
              setScreen('profile');
            }
          }}
        />
      ) : screen === 'profile' ? (
        <ProfileScreen
          profile={profile}
          kycStatus={kyc.status}
          onUpdateAvatar={(avatar) => setProfile((cur) => ({ ...cur, avatar }))}
          onEdit={() => {
            setEditProfileFrom('profile');
            setScreen('editProfile');
          }}
          onKyc={() => {
            setKycFrom('profile');
            setScreen('kyc');
          }}
          onRefer={() => setScreen('refer')}
          onOffers={() => {
            setOffersFrom('profile');
            setScreen('offers');
          }}
          onHelp={() => openHelp('profile')}
          onPreferences={() => setScreen('preferences')}
          onAbout={() => setScreen('about')}
          onSecurity={() => setScreen('security')}
          onLogout={handleLogout}
          onOpenHome={() => setScreen('home')}
          onOpenMyRide={() => navigateProtected('rides')}
          onOpenScan={() => navigateProtected('scan')}
          onOpenWallet={openWallet}
        />
      ) : screen === 'bluetooth' ? (
        <BluetoothScreen
          onBack={() => setScreen('scan')}
          onUnlock={(scooter) => {
            setUnlockFrom('bluetooth');
            setUnlockScooter(scooter);
            setScreen('unlocking');
          }}
        />
      ) : screen === 'unlocking' ? (
        <UnlockingScreen
          scooter={unlockScooter}
          onBack={() => setScreen(unlockFrom)}
          onStart={() => {
            setRideFrom('unlocking');
            const code = unlockScooter?.code || 'EV-1042';
            if (!trip) {
              const start = Date.now();
              setTrip({
                pickupName: selectedZone?.name || 'Gotri',
                dropName: selectedZone?.name || 'Gotri',
                pickupAt: start,
                dropAt: start + 2 * 60 * 60 * 1000,
              });
            }
            if (!receipt) setReceipt({ bookingId: code.replace('-', '') });
            setScreen('ride');
          }}
        />
      ) : screen === 'scan' ? (
        <ScanScreen
          phone={profile.phone}
          onOpenHome={() => setScreen('home')}
          onOpenMyRide={() => navigateProtected('rides')}
          onOpenProfile={() => navigateProtected('profile')}
          onOpenWallet={openWallet}
          onFindNearby={() => {
            setScreen('home');
            setLocationOpen(true);
          }}
          onScan={() => {
            setUnlockFrom('scan');
            setUnlockScooter(null);
            setScreen('unlocking');
          }}
          onBluetooth={() => setScreen('bluetooth')}
        />
      ) : screen === 'rideDetail' ? (
        <RideDetailScreen ride={pastRide} onBack={() => setScreen('rides')} />
      ) : screen === 'rides' ? (
        <MyRidesScreen
          onOpenHome={() => setScreen('home')}
          onOpenScan={() => navigateProtected('scan')}
          onOpenProfile={() => navigateProtected('profile')}
          onOpenWallet={openWallet}
          onOpenRide={(item) => {
            if (item.status === 'ongoing') {
              openActiveRide(item);
            } else {
              setPastRide(item);
              setScreen('rideDetail');
            }
          }}
          onOpenActiveRide={(item) => {
            openActiveRide(item);
          }}
          phone={profile.phone}
        />
      ) : screen === 'home' ? (
        <View style={styles.stage}>
          {home}
          <Modal
            visible={locationOpen}
            animationType="slide"
            presentationStyle="fullScreen"
            statusBarTranslucent
            onRequestClose={() => setLocationOpen(false)}
          >
            <LocationScreen
              selectedZone={selectedZone}
              onBack={() => setLocationOpen(false)}
              onSelectZone={(zone) => {
                setSelectedZone(zone);
                setLocationOpen(false);
                setCalendarTriggerTick((t) => t + 1);
              }}
            />
          </Modal>
        </View>
      ) : screen === 'login' ? (
        <LoginScreen
          onBack={() => {
            const protectedScreens = ['rides', 'scan', 'wallet', 'profile', 'editProfile', 'myRides', 'login', 'otp'];
            const target = (!loginReturnTo || protectedScreens.includes(loginReturnTo)) ? 'home' : loginReturnTo;
            setPendingBooking(null);
            setLoginReturnTo('home');
            setScreen(target);
          }}
          onContinue={async (nextPhone) => {
            setPhone(nextPhone);
            await sendRiderOtp(nextPhone);
            setScreen('otp');
          }}
        />
      ) : screen === 'otp' ? (
        <OtpScreen
          phone={phone}
          onEdit={() => setScreen('login')}
          onBack={() => setScreen('login')}
          onSuccess={(authResult) => {
            setIsLoggedIn(true);
            const renter = authResult?.renter;
            setProfile((current) => ({ ...current, phone: renter?.mobile || last10(phone) }));
            if (!renter) setStoredRider({ mobile: last10(phone) });
            if (renter) {
              setProfile((current) => ({
                ...current,
                name: renter.rider_name || renter.name || current.name,
                phone: renter.mobile || current.phone,
                gender: renter.gender || current.gender,
                dob: renter.date_of_birth || current.dob,
                address: renter.address || renter.present_address || current.address,
              }));
              setKyc(kycFromStatus(renter.kyc_status));
            } else {
              const mobile = last10(phone);
              if (mobile) {
                apiGet(`/renters/check-mobile/${mobile}`)
                  .then((body) => {
                    const r = body?.renter;
                    if (!r) return;
                    setProfile((current) => ({
                      ...current,
                      name: r.rider_name || r.name || current.name,
                      phone: r.mobile || current.phone,
                      gender: r.gender || current.gender,
                      dob: r.date_of_birth || current.dob,
                      address: r.address || r.present_address || current.address,
                    }));
                    setStoredRider(r);
                    setKyc(kycFromStatus(r.kyc_status));
                  })
                  .catch(() => {});
              }
            }

            const resolvedName = (renter?.rider_name || renter?.name || '').trim().toLowerCase();
            const isNewRider = Boolean(
              authResult?.is_new_rider ||
              !renter ||
              !resolvedName ||
              resolvedName === 'evegah rider' ||
              resolvedName === 'rider' ||
              !renter?.address
            );

            if (isNewRider) {
              setEditProfileFrom('home');
              setScreen('editProfile');
            } else if (pendingBooking) {
              setEditProfileFrom('pendingBooking');
              setScreen('editProfile');
            } else if (loginReturnTo && loginReturnTo !== 'home') {
              const target = loginReturnTo;
              setLoginReturnTo('home');
              setScreen(target);
            } else {
              setScreen('home');
            }
          }}
        />
      ) : (
        <View style={styles.stage}>
          {home}
        </View>
      )}
      {walletIntro ? (
        <WalletIntro
          active={screen}
          onOpenHome={() => setScreen('home')}
          onOpenMyRide={() => navigateProtected('rides')}
          onOpenScan={() => navigateProtected('scan')}
          onOpenProfile={() => navigateProtected('profile')}
          onOpen={() => {
            setScreen('wallet');
            setWalletIntroSeen(true);
            setHasSeenWalletIntro();
          }}
          onDone={() => {
            setWalletIntro(false);
            setWalletIntroSeen(true);
            setHasSeenWalletIntro();
          }}
        />
      ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    elevation: 8,
  },
  booked: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 6,
    elevation: 12,
  },
  ride: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 7,
    elevation: 16,
  },
  ended: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 8,
    elevation: 20,
  },
});
