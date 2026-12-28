import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AuthLayout from '../components/AuthLayout';
import { useFormField } from '../components/KeyboardForm';
import { Button, Card, Notice } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { indianMobileValidationMessage, isValidIndianMobile } from '../utils/phoneValidation';
import { openPrivacyPolicy, openTerms } from '../utils/legal';

function LoginForm({ onContinue }) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const field = useFormField();
  const ready = isValidIndianMobile(phone);

  const submit = async () => {
    const invalid = indianMobileValidationMessage(phone);
    if (invalid) {
      setError(invalid);
      return;
    }
    Keyboard.dismiss();
    setError('');
    setLoading(true);
    try {
      await onContinue?.(phone);
    } catch (err) {
      setError(
        err?.status === 401
          ? 'Sign-in is temporarily unavailable. Please try again later.'
          : err?.message || 'Could not send the OTP. Please try again.'
      );
      setLoading(false);
    }
  };

  return (
    <>
      <Card style={{ gap: spacing.lg }}>
        <View ref={field.ref} collapsable={false} style={{ gap: spacing.sm }}>
          <Text style={typography.label}>MOBILE NUMBER</Text>
          <View style={[styles.inputRow, focused && styles.inputFocused]}>
            <Text style={styles.prefix}>+91</Text>
            <View style={styles.sep} />
            <TextInput
              value={phone}
              onChangeText={(t) => {
                setError('');
                setPhone(t.replace(/\D/g, '').slice(0, 10));
              }}
              onFocus={() => { setFocused(true); field.onFocus(); }}
              onBlur={() => setFocused(false)}
              onSubmitEditing={submit}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={10}
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.textSubtle}
              selectionColor={colors.violet}
              style={styles.input}
            />
            {ready ? <Ionicons name="checkmark-circle" size={20} color={colors.success} /> : null}
          </View>
          <Text style={typography.small}>We'll send a 4-digit OTP to verify your number.</Text>
        </View>
        {error ? <Notice tone="error" text={error} /> : null}
        <Button title="Get OTP" icon="arrow-forward" onPress={submit} loading={loading} disabled={phone.length < 10} />
      </Card>
      <Text style={styles.terms}>
        By continuing, you agree to our{' '}
        <Text style={styles.link} onPress={openTerms}>Terms of Service</Text> and{' '}
        <Text style={styles.link} onPress={openPrivacyPolicy}>Privacy Policy</Text>.
      </Text>
    </>
  );
}

export default function LoginScreen({ onContinue, onBack }) {
  return (
    <AuthLayout
      title="Welcome to Evegah"
      subtitle="Sign in to book and manage your electric rides."
      image={require('../assets/home/vehicle-city.png')}
      onBack={onBack}
    >
      <LoginForm onContinue={onContinue} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  inputFocused: { borderColor: colors.violet, backgroundColor: colors.surface },
  prefix: { fontFamily: fonts.bold, fontSize: 16, color: colors.primary },
  sep: { width: 1, height: 24, backgroundColor: colors.border },
  input: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: colors.text, letterSpacing: 0.5 },
  terms: { ...typography.small, textAlign: 'center', paddingHorizontal: spacing.md },
  link: { fontFamily: fonts.bold, color: colors.accent },
});
