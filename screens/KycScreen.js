import { useCallback, useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import KeyboardForm, { useFormField } from '../components/KeyboardForm';
import DigiLockerModal from '../components/DigiLockerModal';
import SelfieCapture from '../components/SelfieCapture';
import { Button, Card, Hero, Loading, Notice, ui } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { getKycStatus, initiateDigiLocker, last10, requestAadhaarOtp, resolveMediaUrl, submitKycSelfie, unwrap, verifyAadhaarOtp } from '../services/api';
import { isDigiLockerUnavailable, isKycVerified, kycTone, normalizeKycDetails } from '../utils/kyc';

function formatAadhaar(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 12);
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8, 12)].filter(Boolean).join(' ');
}

function maskAadhaar(value) {
  const s = String(value || '');
  const digits = s.replace(/\D/g, '');
  return digits.length === 12 ? `XXXX XXXX ${digits.slice(-4)}` : s;
}

function Input({ label, ...props }) {
  const field = useFormField();
  return (
    <View ref={field.ref} collapsable={false} style={{ gap: spacing.sm }}>
      <Text style={typography.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.textSubtle} onFocus={field.onFocus} style={ui.input} {...props} />
    </View>
  );
}

function Details({ details }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const uri = !photoFailed && details.photo ? resolveMediaUrl(details.photo) : null;
  const rows = [
    ['Name', details.name],
    ['Date of birth', details.dob],
    ['Gender', details.gender],
    ['Aadhaar', maskAadhaar(details.aadhaar)],
    ['Driving licence', details.drivingLicense],
    ['Address', details.address],
  ].filter(([, v]) => v);
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={styles.detailsHead}>
        {uri ? (
          <Image accessibilityLabel="Aadhaar photo" source={{ uri }} style={styles.photo} contentFit="cover" cachePolicy="none" onError={() => setPhotoFailed(true)} />
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}><Ionicons name="person" size={28} color={colors.violetSoft} /></View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={typography.h3}>{details.name || 'Identity details'}</Text>
          <Text style={typography.caption}>{uri ? 'Photo from your Aadhaar record' : 'No photo available'}</Text>
        </View>
      </View>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={[typography.small, { width: 110 }]}>{label}</Text>
          <Text style={[typography.bodyStrong, { flex: 1, textAlign: 'right' }]}>{String(value)}</Text>
        </View>
      ))}
      {details.documents.length ? (
        <View style={styles.docs}>
          {details.documents.map((d, i) => (
            <View key={`${d.type}-${i}`} style={styles.doc}>
              <Ionicons name="document-text-outline" size={14} color={colors.accent} />
              <Text style={styles.docText}>{d.name || d.type}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function StatusCard({ status, faceMatch, submitted }) {
  const raw = kycTone(status);
  const tone = raw === 'warning' && !submitted ? 'info' : raw;
  const verified = isKycVerified(status);
  const review = tone === 'warning';
  const color = { success: colors.successStrong, warning: colors.warningStrong, error: colors.danger, info: colors.accent }[tone];
  const bg = { success: colors.successBg, warning: colors.warningBg, error: colors.dangerBg, info: colors.tint }[tone];
  const icon = { success: 'shield-checkmark', warning: 'time-outline', error: 'close-circle-outline', info: 'shield-outline' }[tone];
  const message = verified
    ? faceMatch?.matched ? 'Your selfie matched your Aadhaar photo and your KYC is verified.' : 'Your identity has been verified.'
    : review
    ? 'We have received your details. Our team will review them and update your KYC status.'
    : tone === 'error' ? 'Your KYC could not be approved. Please verify again.' : 'Verify your identity to ride with Evegah.';
  return (
    <Card style={styles.statusCard}>
      <View style={[styles.statusIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={24} color={color} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={typography.label}>KYC STATUS</Text>
        <Text style={[typography.h3, { color }]}>{tone === 'info' ? 'Pending' : status}</Text>
        <Text style={typography.small}>{message}</Text>
      </View>
    </Card>
  );
}

export default function KycScreen({ profile, onBack, onKycComplete }) {
  const mobile = last10(profile?.phone);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [details, setDetails] = useState(null);
  const [faceMatch, setFaceMatch] = useState(null);
  const [finished, setFinished] = useState(false);
  const [mode, setMode] = useState('digilocker');
  const [digiUnavailable, setDigiUnavailable] = useState(false);
  const [session, setSession] = useState(null);
  const [completedSession, setCompletedSession] = useState(null);
  const [selfieOpen, setSelfieOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [aadhaar, setAadhaar] = useState('');
  const [referenceId, setReferenceId] = useState(null);
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (mobile) {
          const data = unwrap(await getKycStatus(mobile));
          if (!active || !data) return;
          setStatus(data.kyc_status || '');
          const submitted = data.is_verified || (data.digilocker_verified && data.selfie_captured);
          if (submitted) {
            const d = normalizeKycDetails(data);
            if (!d.photo && data.aadhaar_photo_available !== false && data.photo_url && (data.is_verified || data.aadhaar_photo_available)) {
              d.photo = normalizeKycDetails({ photo: data.photo_url }).photo;
            }
            setDetails(d);
            setFinished(true);
          }
        }
      } catch (_) {
        // The rider can still start verification if the status check fails.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [mobile]);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const complete = (d, nextStatus, match = null) => {
    setStatus(nextStatus);
    setFaceMatch(match);
    setFinished(true);
    setCompletedSession(null);
    setNotice(null);
    onKycComplete?.({
      name: d.name,
      dob: d.dob,
      gender: d.gender,
      address: d.address,
      aadhaar: maskAadhaar(d.aadhaar),
      drivingLicense: d.drivingLicense,
      kyc_status: nextStatus,
    });
  };

  const startDigiLocker = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await initiateDigiLocker(mobile);
      if (!res?.sessionId || !res?.authorizationUrl) throw new Error('DigiLocker did not return a sign-in link.');
      setSession(res);
    } catch (err) {
      if (isDigiLockerUnavailable(err)) {
        setDigiUnavailable(true);
        setMode('otp');
        setNotice({ tone: 'warning', text: 'DigiLocker is unavailable right now. You can verify with an Aadhaar OTP instead.' });
      } else {
        setNotice({ tone: 'error', text: err?.message || 'Could not start DigiLocker verification.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const onDigiResult = useCallback((result) => {
    const id = result?.sessionId || session?.sessionId;
    setSession(null);
    if (result?.state === 'completed' && result.kyc) {
      setDetails(normalizeKycDetails(result.kyc));
      setCompletedSession(id);
      setNotice({ tone: 'success', text: 'Documents received from DigiLocker. Take a selfie to finish.' });
      return;
    }
    const fallback = result?.state === 'expired' ? 'Your DigiLocker session expired. Please try again.' : 'DigiLocker verification failed. Please try again.';
    setNotice({ tone: 'error', text: (typeof result?.error === 'string' && result.error) || fallback });
  }, [session]);

  const onDigiCancel = async () => {
    setSession(null);
    setNotice({ tone: 'info', text: 'DigiLocker verification was cancelled.' });
  };

  const submitSelfie = async (image) => {
    if (!completedSession) throw new Error('Complete DigiLocker verification first.');
    const res = await submitKycSelfie(mobile, completedSession, image);
    if (res?.selfieStored === false) throw new Error('Your selfie could not be saved. Please try again.');
    setSelfieOpen(false);
    complete(details, res?.kyc_status || 'Under Review', res?.faceMatch || null);
  };

  const sendOtp = async () => {
    const digits = aadhaar.replace(/\D/g, '');
    if (digits.length !== 12) {
      setNotice({ tone: 'error', text: 'Enter a valid 12-digit Aadhaar number.' });
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setNotice(null);
    try {
      const res = unwrap(await requestAadhaarOtp(digits, mobile));
      if (!res?.reference_id) throw new Error(res?.message || 'Could not send the OTP.');
      setReferenceId(String(res.reference_id));
      setOtp('');
      setResendIn(30);
    } catch (err) {
      setNotice({ tone: 'error', text: err?.message || 'Could not send the OTP.' });
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.length !== 6) {
      setNotice({ tone: 'error', text: 'Enter the 6-digit OTP.' });
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setNotice(null);
    try {
      const res = unwrap(await verifyAadhaarOtp(referenceId, otp, mobile));
      if (!res?.is_verified && !isKycVerified(res?.kyc_status)) throw new Error(res?.message || 'Verification failed.');
      const d = normalizeKycDetails(res);
      if (!d.aadhaar) d.aadhaar = maskAadhaar(aadhaar);
      setDetails(d);
      setReferenceId(null);
      setAadhaar('');
      setOtp('');
      complete(d, res.kyc_status || 'Verified');
    } catch (err) {
      setNotice({ tone: 'error', text: err?.message || 'Invalid OTP. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setFinished(false);
    setDetails(null);
    setFaceMatch(null);
    setNotice(null);
  };

  let footer = null;
  if (!loading) {
    if (finished) footer = <Button title="Done" onPress={onBack} />;
    else if (completedSession) footer = <Button title="Take selfie" icon="camera-outline" onPress={() => setSelfieOpen(true)} />;
    else if (mode === 'digilocker') footer = <Button title="Continue with DigiLocker" icon="lock-closed-outline" loading={busy} disabled={!mobile} onPress={startDigiLocker} />;
    else if (referenceId) footer = <Button title="Verify OTP" loading={busy} disabled={otp.length !== 6} onPress={verifyOtp} />;
    else footer = <Button title="Send OTP" loading={busy} disabled={aadhaar.replace(/\D/g, '').length !== 12} onPress={sendOtp} />;
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Hero title="KYC verification" subtitle="Verify your identity securely" onBack={onBack} />
      <KeyboardForm footer={footer} hideFooterOnKeyboard>
        {loading ? <Loading label="Checking your KYC status" /> : (
          <>
            {!mobile ? <Notice tone="error" text="Sign in again to verify your identity." /> : null}
            {!completedSession ? <StatusCard status={status} faceMatch={faceMatch} submitted={finished} /> : null}
            {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}
            {details ? <Details details={details} /> : null}

            {finished && kycTone(status) === 'error' ? <Button title="Verify again" variant="secondary" onPress={restart} /> : null}

            {!finished && !completedSession && mode === 'digilocker' ? (
              <>
                <Card style={{ gap: spacing.md }}>
                  <Text style={typography.h3}>Verify with DigiLocker</Text>
                  {[
                    ['log-in-outline', 'Sign in to DigiLocker and give consent'],
                    ['document-text-outline', 'We fetch your Aadhaar and driving licence details'],
                    ['camera-outline', 'Take a live selfie to confirm it is you'],
                  ].map(([icon, text]) => (
                    <View key={icon} style={styles.step}>
                      <View style={styles.stepIcon}><Ionicons name={icon} size={18} color={colors.accent} /></View>
                      <Text style={[typography.body, { flex: 1 }]}>{text}</Text>
                    </View>
                  ))}
                </Card>
                <Button title="Use Aadhaar OTP instead" variant="outline" onPress={() => { setMode('otp'); setNotice(null); }} />
              </>
            ) : null}

            {!finished && !completedSession && mode === 'otp' ? (
              <>
                <Card style={{ gap: spacing.md }}>
                  <Text style={typography.h3}>Aadhaar OTP verification</Text>
                  {referenceId ? (
                    <>
                      <Text style={typography.small}>Enter the 6-digit OTP sent to the mobile number linked with {maskAadhaar(aadhaar)}.</Text>
                      <Input label="OTP" value={otp} onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="6-digit OTP" maxLength={6} autoComplete="one-time-code" />
                      <View style={ui.between}>
                        <Text style={styles.link} onPress={() => { setReferenceId(null); setOtp(''); setNotice(null); }}>Change Aadhaar</Text>
                        {resendIn > 0 ? <Text style={typography.caption}>Resend in {resendIn}s</Text> : <Text style={styles.link} onPress={sendOtp}>Resend OTP</Text>}
                      </View>
                    </>
                  ) : (
                    <>
                      <Input label="AADHAAR NUMBER" value={aadhaar} onChangeText={(t) => setAadhaar(formatAadhaar(t))} keyboardType="number-pad" placeholder="XXXX XXXX XXXX" maxLength={14} />
                      <Text style={typography.caption}>By continuing, you consent to Evegah verifying your Aadhaar details for KYC.</Text>
                    </>
                  )}
                </Card>
                {!digiUnavailable && !referenceId ? <Button title="Use DigiLocker instead" variant="outline" onPress={() => { setMode('digilocker'); setNotice(null); }} /> : null}
              </>
            ) : null}
          </>
        )}
      </KeyboardForm>
      <DigiLockerModal session={session} onResult={onDigiResult} onCancel={onDigiCancel} />
      {selfieOpen ? <SelfieCapture visible onClose={() => setSelfieOpen(false)} onSubmit={submitSelfie} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  statusCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  statusIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  detailsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 72, height: 84, borderRadius: radii.md, backgroundColor: colors.tint },
  photoEmpty: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSoft, paddingTop: spacing.md },
  docs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.tint, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill },
  docText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.accent },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIcon: { width: 36, height: 36, borderRadius: radii.md, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.violet },
});
