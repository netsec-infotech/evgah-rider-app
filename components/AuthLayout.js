import { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import KeyboardForm from './KeyboardForm';
import { IconButton, useCompact } from './ui';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, spacing } from '../theme';

export default function AuthLayout({ title, subtitle, image, onBack, children }) {
  const insets = useSafeAreaInsets();
  const compact = useCompact();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!onBack) return false;
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}
      >
        <View style={styles.topRow}>
          {onBack ? <IconButton icon="arrow-back" label="Back" onPress={onBack} /> : <View />}
          <View style={styles.logoPill}>
            <Image source={require('../assets/login/evegah-logo.png')} style={styles.logo} contentFit="contain" />
          </View>
        </View>
        <View style={styles.copyRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.title, compact && { fontSize: 21, lineHeight: 27 }]}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <Image source={image} style={compact ? styles.artSmall : styles.art} contentFit="contain" />
        </View>
      </LinearGradient>
      <KeyboardForm contentStyle={styles.body}>{children}</KeyboardForm>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radii.hero,
    borderBottomRightRadius: radii.hero,
    gap: spacing.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoPill: { backgroundColor: colors.white, borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6 },
  logo: { width: 76, height: 24 },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontFamily: fonts.extrabold, fontSize: 25, lineHeight: 31, color: colors.white, letterSpacing: -0.5 },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.onPrimaryMuted },
  art: { width: 120, height: 96 },
  artSmall: { width: 88, height: 70 },
  body: { padding: spacing.xl },
});
