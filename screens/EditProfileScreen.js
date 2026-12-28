import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import KeyboardForm, { useFormField } from '../components/KeyboardForm';
import { Button, Card, Chip, Hero, Notice, ui } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, radii, spacing, typography } from '../theme';
import { resolveMediaUrl } from '../services/api';

const GENDERS = ['Male', 'Female', 'Other'];

function formatDob(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('/');
}

function formatAadhaar(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 12);
  return [digits.slice(0, 4), digits.slice(4, 8), digits.slice(8, 12)].filter(Boolean).join(' ');
}

function Field({ label, icon, style, ...props }) {
  const field = useFormField();
  const [focused, setFocused] = useState(false);
  return (
    <View ref={field.ref} collapsable={false} style={styles.field}>
      <Text style={typography.label}>{label.toUpperCase()}</Text>
      <View style={[styles.inputWrap, focused && styles.inputFocused, props.editable === false && styles.inputLocked]}>
        <Ionicons name={icon} size={18} color={focused ? colors.violet : colors.textSubtle} />
        <TextInput
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.violet}
          onFocus={() => { setFocused(true); field.onFocus(); }}
          onBlur={() => setFocused(false)}
          style={[styles.input, style]}
          {...props}
        />
      </View>
    </View>
  );
}

export default function EditProfileScreen({ profile, onBack, onSave, isMandatory = false }) {
  const rawName = (profile?.name || '').trim();
  const placeholderName = ['evegah rider', 'rider'].includes(rawName.toLowerCase());
  const [name, setName] = useState(placeholderName ? '' : rawName);
  const phone = String(profile?.phone || '').replace(/^\+91\s*/, '');
  const [email, setEmail] = useState(profile?.email || '');
  const [drivingLicense, setDrivingLicense] = useState(profile?.drivingLicense || profile?.dl_number || '');
  const [dob, setDob] = useState(profile?.dob || '');
  const [gender, setGender] = useState(profile?.gender || 'Other');
  const [address, setAddress] = useState(profile?.address || '');
  const [aadhaar, setAadhaar] = useState(profile?.aadhaar || '');
  const [avatarUri, setAvatarUri] = useState(profile?.avatar || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const pickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Photo access needed', 'Please allow gallery access to upload your profile photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      const asset = !result.canceled && result.assets?.[0];
      if (asset) setAvatarUri(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri);
    } catch (e) {
      Alert.alert('Could not open photos', e?.message || 'Please try again.');
    }
  };

  const handleBack = () => {
    if (isMandatory && (!name.trim() || name.trim().toLowerCase() === 'evegah rider')) {
      setError('Please enter your full name and complete your profile to continue.');
      return;
    }
    onBack?.();
  };

  const save = () => {
    const nextName = name.trim();
    if (!nextName || ['evegah rider', 'rider'].includes(nextName.toLowerCase())) {
      setError('Please enter your full name.');
      return;
    }
    if (isMandatory && !address.trim()) {
      setError('Please provide your residential address.');
      return;
    }
    setError('');
    setSaving(true);
    onSave?.({
      ...profile,
      name: nextName,
      phone: phone.startsWith('+91') ? phone : `+91 ${phone}`,
      email: email.trim(),
      drivingLicense: drivingLicense.trim(),
      gender,
      dob,
      address: address.trim(),
      aadhaar: aadhaar.trim(),
      avatar: avatarUri,
    });
  };

  const avatarSrc = avatarUri ? (avatarUri.startsWith('file:') ? avatarUri : resolveMediaUrl(avatarUri)) : null;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Hero
        title={isMandatory ? 'Complete your profile' : 'Edit profile'}
        subtitle="Keep your rider details up to date"
        onBack={handleBack}
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" onPress={pickAvatar} style={styles.avatar}>
            {avatarSrc ? (
              <Image source={{ uri: avatarSrc }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Ionicons name="person" size={24} color={colors.white} />
            )}
            <View style={styles.avatarBadge}>
              <Ionicons name="camera" size={11} color={colors.primary} />
            </View>
          </Pressable>
        }
      />
      <KeyboardForm
        hideFooterOnKeyboard
        footer={<Button title="Save profile" icon="checkmark" onPress={save} loading={saving} disabled={!name.trim()} />}
      >
        {isMandatory ? <Notice text="Welcome to Evegah! Add your name and address before your first ride." /> : null}
        {error ? <Notice tone="error" text={error} /> : null}

        <Card style={styles.group}>
          <Text style={typography.h3}>Personal details</Text>
          <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} placeholder="Enter full name" autoCapitalize="words" />
          <Field label="Mobile" icon="call-outline" value={phone} editable={false} placeholder="10-digit mobile number" />
          <Field label="Email address" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" />
          <Field label="Date of birth" icon="calendar-outline" value={dob} onChangeText={(v) => setDob(formatDob(v))} placeholder="DD/MM/YYYY" keyboardType="number-pad" />
          <View style={styles.field}>
            <Text style={typography.label}>GENDER</Text>
            <View style={styles.chips}>
              {GENDERS.map((g) => <Chip key={g} label={g} active={gender === g} onPress={() => setGender(g)} />)}
            </View>
          </View>
          <Field
            label="Address"
            icon="home-outline"
            value={address}
            onChangeText={setAddress}
            placeholder="Enter your residential address"
            multiline
            style={styles.multiline}
          />
        </Card>

        <Card style={styles.group}>
          <Text style={typography.h3}>Identity documents</Text>
          <Field
            label="Driving licence number"
            icon="card-outline"
            value={drivingLicense}
            onChangeText={(v) => setDrivingLicense(v.toUpperCase())}
            placeholder="e.g. GJ06 20200012345"
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Field
            label="Aadhaar number"
            icon="finger-print-outline"
            value={aadhaar}
            onChangeText={(v) => setAadhaar(formatAadhaar(v))}
            placeholder="XXXX XXXX XXXX"
            keyboardType="number-pad"
          />
        </Card>
      </KeyboardForm>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 50, height: 50, borderRadius: 25 },
  avatarBadge: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  group: { gap: spacing.md },
  field: { gap: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: ui.input.borderColor,
    backgroundColor: colors.surfaceMuted,
  },
  inputFocused: { borderColor: colors.violet, backgroundColor: colors.surface },
  inputLocked: { backgroundColor: colors.surfaceAlt },
  input: { flex: 1, fontSize: 15, fontFamily: ui.input.fontFamily, color: colors.text, paddingVertical: spacing.md },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
