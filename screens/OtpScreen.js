import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AuthLayout from '../components/AuthLayout';
import { useFormField } from '../components/KeyboardForm';
import { Button, Card, Notice } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { sendRiderOtp, verifyRiderOtp } from '../services/api';

const DIGITS = 4;
const RESEND_SECONDS = 30;

function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '').slice(-10);
  return d.length < 10 ? `+91 ${d}` : `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
}

function OtpForm({ phone, onEdit, onSuccess }) {
  const inputRef = useRef(null);
  const field = useFormField();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const busy = useRef(false);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const verify = async (value = code) => {
    if (value.length < DIGITS || busy.current) return;
    busy.current = true;
    setVerifying(true);
    setError('');
    setInfo('');
    try {
      const res = await verifyRiderOtp(phone, value);
      onSuccess?.(res);
    } catch (err) {
      busy.current = false;
      setVerifying(false);
      setError(err?.message || 'Invalid OTP. Please try again.');
      setCode('');
      inputRef.current?.focus();
    }
  };

  const resend = async () => {
    setError('');
    setInfo('');
    setCode('');
    try {
      await sendRiderOtp(phone);
      setSeconds(RESEND_SECONDS);
      setInfo('A new OTP has been sent.');
      inputRef.current?.focus();
    } catch (err) {
      setError(err?.message || 'Could not resend the OTP.');
    }
  };

  return (
    <Card style={{ gap: spacing.lg }}>
      <View style={styles.phoneRow}>
        <Text style={typography.bodyStrong}>{formatPhone(phone)}</Text>
        <Pressable hitSlop={8} onPress={onEdit}>
          <Text style={styles.link}>Edit</Text>
        </Pressable>
      </View>

      <Pressable ref={field.ref} collapsable={false} onPress={() => inputRef.current?.focus()} style={styles.boxes}>
        {Array.from({ length: DIGITS }).map((_, i) => {
          const active = i === Math.min(code.length, DIGITS - 1);
          return (
            <View key={i} style={[styles.box, code[i] && styles.boxFilled, active && !error && styles.boxActive, error && styles.boxError]}>
              <Text style={styles.digit}>{code[i] || ''}</Text>
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={code}
          autoFocus
          maxLength={DIGITS}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          caretHidden
          editable={!verifying}
          onFocus={field.onFocus}
          onChangeText={(t) => {
            const next = t.replace(/\D/g, '').slice(0, DIGITS);
            setCode(next);
            setError('');
            if (next.length === DIGITS) verify(next);
          }}
          style={styles.hiddenInput}
          accessibilityLabel="One-time password"
        />
      </Pressable>

      {error ? <Notice tone="error" text={error} /> : null}
      {info ? <Notice tone="success" text={info} /> : null}

      <Button title="Verify & continue" icon="arrow-forward" loading={verifying} disabled={code.length < DIGITS} onPress={() => verify()} />

      <View style={styles.resendRow}>
        <Text style={typography.small}>Didn't receive the code? </Text>
        {seconds > 0 ? (
          <Text style={typography.small}>Resend in {seconds}s</Text>
        ) : (
          <Pressable hitSlop={8} onPress={resend}>
            <Text style={styles.link}>Resend OTP</Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

export default function OtpScreen({ phone, onEdit, onSuccess, onBack }) {
  return (
    <AuthLayout
      title="Verify your number"
      subtitle="Enter the 4-digit code we sent by SMS."
      image={require('../assets/login/otp-rider.png')}
      onBack={onBack || onEdit}
    >
      <OtpForm phone={phone} onEdit={onEdit} onSuccess={onSuccess} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.tint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  box: {
    flex: 1,
    height: 60,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: { backgroundColor: colors.tint, borderColor: colors.tintBorder },
  boxActive: { borderColor: colors.violet },
  boxError: { borderColor: colors.danger, backgroundColor: colors.dangerBg },
  digit: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.primary },
  hiddenInput: { ...StyleSheet.absoluteFill, opacity: 0.01, color: 'transparent' },
  resendRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
});
