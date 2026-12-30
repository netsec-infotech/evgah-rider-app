// Shared Evegah design tokens. Every screen and component reads from here.

export const colors = {
  // Brand
  primary: '#2A195C',
  primaryDeep: '#120529',
  primaryDark: '#250952',
  primaryMid: '#3B0F7A',
  accent: '#5B21B6',
  accentStrong: '#4C1D95',
  violet: '#7C3AED',
  violetSoft: '#C4B5FD',
  tint: '#F5F3FF',
  tintStrong: '#EDE9FE',
  tintBorder: '#DDD6FE',
  lime: '#A3E635',

  // Surfaces
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  borderSoft: '#E8EDF5',
  borderStrong: '#CBD5E1',

  // Text
  text: '#0F172A',
  textStrong: '#1E293B',
  textSecondary: '#334155',
  textBody: '#475569',
  textMuted: '#64748B',
  textSubtle: '#94A3B8',
  onPrimary: '#FFFFFF',
  onPrimaryMuted: 'rgba(255, 255, 255, 0.74)',
  onPrimarySoft: '#E9D5FF',

  // Status
  success: '#059669',
  successStrong: '#15803D',
  successBright: '#10B981',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#D97706',
  warningStrong: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#DC2626',
  dangerStrong: '#B91C1C',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  info: '#2563EB',
  infoStrong: '#1D4ED8',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  gold: '#F59E0B',

  // Overlays
  glass: 'rgba(255, 255, 255, 0.11)',
  glassBorder: 'rgba(255, 255, 255, 0.2)',
  backdrop: 'rgba(15, 23, 42, 0.55)',
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
};

export const gradients = {
  hero: [colors.primaryDeep, colors.primaryDark, colors.primaryMid],
  primary: [colors.primary, colors.accent],
  accent: ['#6D28D9', colors.accentStrong],
  soft: [colors.tint, colors.surface],
};

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export function fontForWeight(weight) {
  const w = weight === 'bold' ? 700 : Number(weight) || 400;
  if (w >= 800) return fonts.extrabold;
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  if (w >= 500) return fonts.medium;
  return fonts.regular;
}

export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5, color: colors.text },
  h1: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: colors.text },
  h2: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: colors.text },
  h3: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.textStrong },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.textBody },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.text },
  small: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.textMuted },
  caption: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, color: colors.textMuted },
  label: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, letterSpacing: 0.6, color: colors.textMuted },
  button: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.onPrimary },
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  hero: 28,
  pill: 999,
};

export const shadows = {
  card: {
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  raised: {
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
};

export const layout = {
  screenPadding: spacing.lg,
  tabBarSpace: 112,
};

const theme = { colors, gradients, fonts, typography, spacing, radii, shadows, layout };
export default theme;
