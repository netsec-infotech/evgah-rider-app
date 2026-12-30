import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { apiGet, getAuthToken, resolveMediaUrl } from '../services/api';
import { isLightColor, parseSliderConfig, transparentOf } from '../utils/sliders';
import { Text } from '../theme/Text';
import { colors, fonts, radii } from '../theme';

// The admin preview renders slides on a 290 x 280 canvas.
const PREVIEW_W = 290;
const PREVIEW_H = 280;

export async function fetchSliderConfig() {
  const opts = { noStore: true };
  try {
    const config = parseSliderConfig(await apiGet('/app-sliders', { ...opts, anonymous: true }));
    if (config) return config;
  } catch (err) {
    if (!(await getAuthToken())) throw err;
  }
  const config = parseSliderConfig(await apiGet('/settings/app_slider', { ...opts, keepSession: true }));
  if (!config) throw new Error('Slider configuration is unavailable.');
  return config;
}

export function useAppSliders(screen, focused = true) {
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState('loading');
  const signature = useRef('');
  const alive = useRef(true);
  const wasFocused = useRef(focused);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchSliderConfig();
      if (!alive.current) return;
      const sig = JSON.stringify(next);
      if (sig !== signature.current) {
        signature.current = sig;
        setConfig(next);
      }
      setStatus('ready');
    } catch (_) {
      if (alive.current) setStatus((prev) => (prev === 'ready' ? prev : 'error'));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, [refresh]);

  useEffect(() => {
    if (focused && !wasFocused.current) refresh();
    wasFocused.current = focused;
  }, [focused, refresh]);

  return {
    slides: config ? config[screen] || [] : [],
    direction: config?.direction || 'ltr',
    autoPlayMs: config?.autoPlayMs || 4000,
    updatedAt: config?.updatedAt || null,
    status,
    refresh,
  };
}

function slideFont(key) {
  const k = String(key || '');
  if (k.includes('sans')) return { fontFamily: fonts.bold };
  if (k.includes('bold')) return { fontFamily: fonts.extrabold, textTransform: 'uppercase', letterSpacing: -0.5 };
  if (k.includes('serif') || k.includes('playfair')) {
    return { fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }), fontWeight: '700' };
  }
  if (k.includes('mono') || k.includes('space')) {
    return { fontFamily: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }), fontWeight: '700' };
  }
  if (['outfit', 'jakarta', 'inter', 'poppins', 'montserrat', 'roboto'].some((n) => k.includes(n))) return { fontFamily: fonts.bold };
  return { fontFamily: 'Caveat_700Bold' };
}

function Slide({ slide, slideKey, width, height, screen, updatedAt, onCta, onEmpty }) {
  const k = width / PREVIEW_W;
  const ky = height / PREVIEW_H;
  const [bgFailed, setBgFailed] = useState(false);
  const [frontFailed, setFrontFailed] = useState(false);
  const withVersion = (path) => {
    const url = resolveMediaUrl(path);
    if (!url || !updatedAt || url.startsWith('data:')) return url;
    return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(updatedAt)}`;
  };
  const bgUri = slide.bg && !bgFailed ? withVersion(slide.bg) : null;
  const frontUri = slide.showCutout && !frontFailed ? withVersion(slide.front) : null;
  const font = slideFont(slide.fontKey);
  const titleSize = Math.round(slide.titleFontSize * 0.72) * k;
  const subSize = Math.max(10, Math.round(slide.subFontSize * 0.75) * k);
  const ctaSize = Math.max(10, Math.round(slide.ctaFontSize * 0.75) * k);
  const hasText = slide.showBadge || slide.showTitle || slide.showSubtitle || slide.showCta;
  const empty = !hasText && !bgUri && !frontUri;
  useEffect(() => {
    if (empty) onEmpty(slideKey);
  }, [empty, onEmpty, slideKey]);
  const bgTransform = [
    { translateX: slide.bgOffsetX * k },
    { translateY: slide.bgOffsetY * k },
    { scale: slide.bgScale },
  ];

  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: colors.tint }}>
      <LinearGradient
        colors={isLightColor(slide.titleColor)
          ? [colors.primaryDeep, colors.primary, colors.primaryMid]
          : screen === 'rent' ? [colors.tintStrong, '#E0E7FF', colors.surfaceAlt] : ['#CCFBF1', '#E0E7FF', colors.surfaceMuted]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { opacity: slide.bgOpacity, transform: bgTransform }]}>
        {bgUri ? (
          <Image
            source={{ uri: bgUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => setBgFailed(true)}
          />
        ) : null}
      </View>

      <LinearGradient
        pointerEvents="none"
        colors={[slide.overlayColor, transparentOf(slide.overlayColor)]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[StyleSheet.absoluteFill, { opacity: slide.overlayOpacity, zIndex: 2 }]}
      />

      {frontUri ? (
        <Image
          pointerEvents="none"
          source={{ uri: frontUri }}
          contentFit="contain"
          onError={() => setFrontFailed(true)}
          style={{
            position: 'absolute',
            right: slide.cutoutRight * k,
            bottom: slide.cutoutBottom * k,
            width: slide.cutoutWidth * slide.cutoutScale * 0.7 * k,
            height: slide.cutoutHeight * slide.cutoutScale * 0.7 * k,
            zIndex: slide.depthEffect ? 6 : 3,
          }}
        />
      ) : null}

      {hasText ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: `${slide.textWidthPercent}%`,
            paddingTop: Math.max(0, slide.textOffsetY * ky),
            paddingLeft: Math.max(0, slide.textOffsetX * k),
            paddingRight: 14 * k,
            gap: 6 * k,
            zIndex: slide.depthEffect ? 3 : 6,
            alignItems: 'flex-start',
          }}
        >
          {slide.showBadge ? (
            <View style={{ backgroundColor: slide.badgeBg, borderRadius: radii.pill, paddingHorizontal: 8 * k, paddingVertical: 2 * k }}>
              <Text style={{ color: slide.badgeTextColor, fontSize: 8.5 * k, fontFamily: fonts.extrabold, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                {slide.badge}
              </Text>
            </View>
          ) : null}
          {slide.showTitle ? (
            <Text style={[font, { color: slide.titleColor, fontSize: titleSize, lineHeight: titleSize * 1.15, opacity: slide.titleOpacity }]}>
              {slide.title}
            </Text>
          ) : null}
          {slide.showSubtitle ? (
            <Text style={[font, { color: slide.subColor, fontSize: subSize, lineHeight: subSize * 1.3, opacity: slide.subOpacity }]}>
              {slide.subtitle}
            </Text>
          ) : null}
          {slide.showCta ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onCta?.(slide)}
              hitSlop={8}
              style={[
                styles.cta,
                {
                  marginTop: 4 * k,
                  backgroundColor: slide.ctaBg,
                  borderRadius: slide.ctaRadius,
                  paddingHorizontal: 12 * k,
                  paddingVertical: 5 * k,
                  transform: [{ translateX: slide.ctaOffsetX * k }, { translateY: slide.ctaOffsetY * k }],
                },
              ]}
            >
              <Text style={{ color: slide.ctaTextColor, fontSize: ctaSize, fontFamily: fonts.extrabold }}>{slide.cta}</Text>
              <Ionicons name="arrow-forward" size={ctaSize} color={slide.ctaTextColor} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function AppSlider({ slider, screen = 'home', onCta, maxHeight = 320, style }) {
  const { slides: allSlides, direction, autoPlayMs, updatedAt, status, refresh } = slider;
  const [emptyKeys, setEmptyKeys] = useState({});
  const onEmpty = useCallback((key) => setEmptyKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true })), []);
  const slides = allSlides
    .map((slide, i) => ({ ...slide, key: `${slide.id}-${i}-${updatedAt || ''}` }))
    .filter((slide) => !emptyKeys[slide.key]);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef(null);
  const indexRef = useRef(0);
  const dragging = useRef(false);
  const count = slides.length;
  const rtl = direction === 'rtl';
  const ordered = rtl ? [...slides].reverse() : slides;
  const height = Math.min(maxHeight, Math.round((width / PREVIEW_W) * PREVIEW_H));

  const goTo = useCallback((next, animated = true) => {
    indexRef.current = next;
    setIndex(next);
    scrollRef.current?.scrollTo({ x: next * width, animated });
  }, [width]);

  useEffect(() => {
    if (!width || !count) return;
    const start = rtl ? count - 1 : 0;
    const t = setTimeout(() => goTo(start, false), 0);
    return () => clearTimeout(t);
  }, [width, count, rtl, goTo]);

  useEffect(() => {
    if (!width || count < 2) return undefined;
    const timer = setInterval(() => {
      if (dragging.current) return;
      const step = rtl ? -1 : 1;
      goTo((indexRef.current + step + count) % count);
    }, autoPlayMs);
    return () => clearInterval(timer);
  }, [width, count, rtl, autoPlayMs, goTo]);

  if (status === 'error') {
    return (
      <Pressable onPress={refresh} style={[styles.error, style]}>
        <Ionicons name="refresh" size={16} color={colors.accent} />
        <Text style={styles.errorText}>Couldn't load banners. Tap to retry.</Text>
      </Pressable>
    );
  }
  if (status === 'ready' && count === 0) return null;

  return (
    <View
      style={[styles.wrap, style, { height: height || 240 }]}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
    >
      {width > 0 && count > 0 ? (
        <>
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            onScrollBeginDrag={() => { dragging.current = true; }}
            onScrollEndDrag={() => { dragging.current = false; }}
            onMomentumScrollEnd={(e) => {
              dragging.current = false;
              const next = Math.round(e.nativeEvent.contentOffset.x / width);
              indexRef.current = next;
              setIndex(next);
            }}
          >
            {ordered.map((slide) => (
              <Slide
                key={slide.key}
                slideKey={slide.key}
                onEmpty={onEmpty}
                slide={slide}
                width={width}
                height={height}
                screen={screen}
                updatedAt={updatedAt}
                onCta={onCta}
              />
            ))}
          </ScrollView>
          {count > 1 ? (
            <View pointerEvents="none" style={styles.dots}>
              {ordered.map((slide, i) => (
                <View key={`${slide.id}-dot-${i}`} style={[styles.dot, i === index && styles.dotActive]} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden', backgroundColor: colors.tint },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 5, zIndex: 10 },
  dots: { position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6, zIndex: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(15,23,42,0.22)' },
  dotActive: { width: 18, backgroundColor: colors.accent },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    backgroundColor: colors.tint,
  },
  errorText: { color: colors.accent, fontSize: 12, fontFamily: fonts.semibold },
});
