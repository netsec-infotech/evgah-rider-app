import { useEffect, useRef } from 'react';
import { ActivityIndicator, BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, shadows, spacing, typography, layout } from '../theme';

export function useCompact() {
  const { height } = useWindowDimensions();
  return height < 720;
}

export function IconButton({ icon, onPress, light = false, label, style, children }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, light ? styles.iconBtnLight : styles.iconBtnDark, pressed && { opacity: 0.7 }, style]}
    >
      <Ionicons name={icon} size={20} color={light ? colors.primary : colors.white} />
      {children}
    </Pressable>
  );
}

// Pinned hero header shared across screens.
export function Hero({ title, subtitle, kicker, onBack, right, children, style }) {
  const insets = useSafeAreaInsets();
  const compact = useCompact();
  const backRef = useRef(onBack);
  backRef.current = onBack;
  const hasBack = Boolean(onBack);
  useEffect(() => {
    if (!hasBack) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current?.();
      return true;
    });
    return () => sub.remove();
  }, [hasBack]);
  return (
    <LinearGradient
      colors={gradients.hero}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop: insets.top + spacing.sm, paddingBottom: compact ? spacing.md : spacing.lg }, style]}
    >
      <View pointerEvents="none" style={styles.orbTop} />
      <View pointerEvents="none" style={styles.orbRight} />
      <View style={styles.heroRow}>
        {onBack ? <IconButton icon="arrow-back" label="Back" onPress={onBack} /> : null}
        <View style={styles.heroCopy}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          <Text style={[styles.heroTitle, compact && { fontSize: 18, lineHeight: 23 }]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.heroSubtitle} numberOfLines={compact ? 1 : 2}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children ? <View style={{ marginTop: compact ? spacing.sm : spacing.md }}>{children}</View> : null}
    </LinearGradient>
  );
}

export function Screen({ hero, children, footer, refreshing, onRefresh, contentStyle, scrollRef, withTabBar = false, scrollProps }) {
  const insets = useSafeAreaInsets();
  const bottom = withTabBar ? layout.tabBarSpace + insets.bottom : footer ? spacing.xl : insets.bottom + spacing.xxl;
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {hero}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottom }, contentStyle]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.violet} colors={[colors.violet]} />
          ) : undefined
        }
        {...scrollProps}
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

export function Footer({ children, style }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }, style]}>{children}</View>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style }) {
  const off = disabled || loading;
  const palette = {
    primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
    secondary: { bg: colors.tint, fg: colors.primary, border: colors.tintBorder },
    outline: { bg: colors.surface, fg: colors.primary, border: colors.border },
    danger: { bg: colors.dangerBg, fg: colors.danger, border: colors.dangerBorder },
    light: { bg: colors.white, fg: colors.primary, border: colors.white },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(loading) }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border },
        off && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : icon ? <Ionicons name={icon} size={18} color={palette.fg} /> : null}
      <Text style={[typography.button, { color: palette.fg }]} numberOfLines={1}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive, style]}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? colors.white : colors.accent} /> : null}
      <Text style={[styles.chipText, active && { color: colors.white }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ title, action, onAction, style }) {
  return (
    <View style={[styles.sectionRow, style]}>
      <Text style={typography.h3}>{title}</Text>
      {action ? (
        <Pressable hitSlop={8} onPress={onAction}>
          <Text style={styles.link}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function StateView({ icon = 'information-circle-outline', title, message, action, onAction, tone = 'neutral', children }) {
  const fg = tone === 'error' ? colors.danger : colors.accent;
  const bg = tone === 'error' ? colors.dangerBg : colors.tint;
  return (
    <View style={styles.state}>
      {children || (
        <View style={[styles.stateIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={28} color={fg} />
        </View>
      )}
      <Text style={[typography.h3, { textAlign: 'center' }]}>{title}</Text>
      {message ? <Text style={[typography.body, { textAlign: 'center' }]}>{message}</Text> : null}
      {action ? <Button title={action} onPress={onAction} variant="secondary" style={{ marginTop: spacing.sm, alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

export function Loading({ label }) {
  return (
    <View style={styles.state}>
      <ActivityIndicator color={colors.violet} size="large" />
      {label ? <Text style={typography.small}>{label}</Text> : null}
    </View>
  );
}

export function Notice({ tone = 'info', text, icon }) {
  const map = {
    info: [colors.tint, colors.tintBorder, colors.accent, 'information-circle-outline'],
    error: [colors.dangerBg, colors.dangerBorder, colors.danger, 'alert-circle-outline'],
    success: [colors.successBg, colors.successBorder, colors.successStrong, 'checkmark-circle-outline'],
    warning: [colors.warningBg, colors.warningBorder, colors.warningStrong, 'warning-outline'],
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: map[0], borderColor: map[1] }]}>
      <Ionicons name={icon || map[3]} size={18} color={map[2]} />
      <Text style={[typography.small, { color: map[2], flex: 1 }]}>{text}</Text>
    </View>
  );
}

const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'rides', label: 'My Rides', icon: 'bicycle' },
  { id: 'scan', label: 'Scan', icon: 'qr-code-outline' },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'profile', label: 'Profile', icon: 'person' },
];

export function TabBar({ active, handlers = {} }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.tabWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const on = tab.id === active;
          const press = on ? undefined : handlers[tab.id];
          if (tab.id === 'scan') {
            return (
              <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} style={styles.tab} onPress={press}>
                <LinearGradient colors={gradients.accent} style={styles.scanBtn}>
                  <Ionicons name={tab.icon} size={22} color={colors.white} />
                </LinearGradient>
                <Text style={[styles.tabLabel, { color: colors.accent }]}>{tab.label}</Text>
              </Pressable>
            );
          }
          return (
            <Pressable key={tab.id} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab} onPress={press}>
              {on ? <View style={styles.tabIndicator} /> : null}
              <Ionicons name={on ? tab.icon : `${tab.icon}-outline`} size={21} color={on ? colors.accent : colors.textSubtle} />
              <Text style={[styles.tabLabel, on && { color: colors.accent, fontFamily: fonts.bold }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const ui = StyleSheet.create({
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.text,
    fontFamily: fonts.medium,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 1, backgroundColor: colors.borderSoft },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: layout.screenPadding, gap: spacing.lg, flexGrow: 1 },
  hero: {
    paddingHorizontal: spacing.xl,
    borderBottomLeftRadius: radii.hero,
    borderBottomRightRadius: radii.hero,
    overflow: 'hidden',
    zIndex: 5,
  },
  orbTop: { position: 'absolute', top: -80, left: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(139, 92, 246, 0.18)' },
  orbRight: { position: 'absolute', bottom: -60, right: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(168, 85, 247, 0.2)' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroCopy: { flex: 1 },
  kicker: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 1.1, color: colors.onPrimarySoft, textTransform: 'uppercase' },
  heroTitle: { fontFamily: fonts.extrabold, fontSize: 21, lineHeight: 27, color: colors.white, letterSpacing: -0.4 },
  heroSubtitle: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17, color: colors.onPrimaryMuted, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  iconBtnDark: { backgroundColor: colors.glass, borderColor: colors.glassBorder },
  iconBtnLight: { backgroundColor: colors.surface, borderColor: colors.border },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xxl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    ...shadows.card,
  },
  button: {
    minHeight: 50,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textSecondary },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.violet },
  state: { alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.lg, gap: spacing.sm },
  stateIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, borderWidth: 1 },
  tabWrap: { position: 'absolute', left: 14, right: 14, bottom: 0, zIndex: 20 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderRadius: 26,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.raised,
  },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 4 },
  tabIndicator: { position: 'absolute', top: -8, width: 22, height: 3, borderRadius: 2, backgroundColor: colors.accent },
  tabLabel: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.textSubtle },
  scanBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginTop: -26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
  },
});
