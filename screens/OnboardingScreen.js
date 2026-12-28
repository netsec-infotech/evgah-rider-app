import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, spacing, typography } from '../theme';

const LOGO = require('../assets/login/evegah-logo.png');

const SLIDES = [
  {
    id: 'find',
    icon: 'location',
    tag: 'Find a zone',
    title: 'Your city,',
    accent: 'charged up.',
    body: 'Pick a nearby Evegah zone and see which electric scooters are ready to ride.',
    image: require('../assets/home/vehicle-city.png'),
    chip: { icon: 'navigate', label: 'Nearby zones' },
  },
  {
    id: 'plan',
    icon: 'calendar',
    tag: 'Choose a plan',
    title: 'Ride on',
    accent: 'your schedule.',
    body: 'Book by the hour, day, week or month with clear pricing before you pay.',
    image: require('../assets/home/vehicle-pro.png'),
    chip: { icon: 'time', label: 'Flexible plans' },
  },
  {
    id: 'green',
    icon: 'leaf',
    tag: 'Go electric',
    title: 'Every kilometre',
    accent: 'counts.',
    body: 'Swap fuel stops for battery swaps and track the CO₂ you save on every ride.',
    image: require('../assets/login/otp-rider.png'),
    chip: { icon: 'flash', label: 'Zero emissions' },
  },
];

export default function OnboardingScreen({ onFinish }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const pager = useRef(null);
  const [index, setIndex] = useState(0);
  const compact = height < 720;
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  const stage = Math.min(width * 0.82, compact ? height * 0.34 : height * 0.4);

  const goTo = (next) => {
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  };

  return (
    <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.logoPill}>
          <Image source={LOGO} style={styles.logo} contentFit="contain" />
        </View>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onFinish} style={styles.skip}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {SLIDES.map((item) => (
          <View key={item.id} style={[styles.page, { width }]}>
            <View style={{ width: stage, height: stage, alignItems: 'center', justifyContent: 'center' }}>
              <View style={[styles.ring, { width: stage, height: stage, borderRadius: stage / 2 }]} />
              <View style={[styles.ringInner, { width: stage * 0.74, height: stage * 0.74, borderRadius: stage }]} />
              <View style={[styles.charge, { width: stage * 0.74, height: stage * 0.74, borderRadius: stage }]} />
              <Image source={item.image} style={{ width: stage * 0.95, height: stage * 0.8 }} contentFit="contain" />
              <View style={[styles.chip, { right: -spacing.sm, top: stage * 0.08 }]}>
                <Ionicons name={item.chip.icon} size={14} color={colors.primary} />
                <Text style={styles.chipText}>{item.chip.label}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>
        <View style={styles.route}>
          {SLIDES.map((item, i) => (
            <View key={item.id} style={styles.routeStep}>
              {i > 0 ? <View style={[styles.routeLine, i <= index && { backgroundColor: colors.accent }]} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.tag}
                onPress={() => goTo(i)}
                style={[styles.routeDot, i <= index && styles.routeDotOn]}
              >
                <Ionicons name={item.icon} size={15} color={i <= index ? colors.white : colors.textSubtle} />
              </Pressable>
            </View>
          ))}
        </View>

        <Animated.View key={slide.id} entering={FadeInDown.duration(320)} style={styles.copy}>
          <Text style={styles.tag}>{slide.tag.toUpperCase()}</Text>
          <Text style={[styles.title, compact && { fontSize: 24, lineHeight: 30 }]}>
            {slide.title}{'\n'}
            <Text style={{ color: colors.violet }}>{slide.accent}</Text>
          </Text>
          <Text style={typography.body}>{slide.body}</Text>
        </Animated.View>

        <Pressable
          accessibilityRole="button"
          onPress={() => (last ? onFinish?.() : goTo(index + 1))}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]}
        >
          <Text style={typography.button}>{last ? 'Start riding' : 'Next'}</Text>
          <View style={styles.ctaIcon}>
            <Ionicons name={last ? 'flash' : 'arrow-forward'} size={18} color={colors.primary} />
          </View>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
  logoPill: { backgroundColor: colors.white, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 7 },
  logo: { width: 84, height: 26 },
  skip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder },
  skipText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  pager: { flex: 1 },
  page: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: 'rgba(124, 58, 237, 0.12)' },
  ringInner: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.06)' },
  charge: { position: 'absolute', borderWidth: 3, borderColor: 'transparent', borderTopColor: colors.lime, borderRightColor: colors.lime, transform: [{ rotate: '20deg' }] },
  chip: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill },
  chipText: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: spacing.xxl, paddingTop: spacing.xl, gap: spacing.lg },
  route: { flexDirection: 'row', alignItems: 'center' },
  routeStep: { flexDirection: 'row', alignItems: 'center' },
  routeLine: { width: 28, height: 2, backgroundColor: colors.border },
  routeDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  routeDotOn: { backgroundColor: colors.primary },
  copy: { gap: spacing.sm, minHeight: 140 },
  tag: { fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 1.2, color: colors.success },
  title: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: colors.text },
  cta: { height: 56, borderRadius: radii.xl, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.xl, paddingRight: 8 },
  ctaIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
});
