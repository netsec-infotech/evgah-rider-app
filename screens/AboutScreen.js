import { colors } from '../theme';
import { Hero } from '../components/ui';
import React from 'react';
import { Dimensions, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../theme/Text';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { openPrivacyPolicy } from '../utils/legal';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardEnter } from '../utils/cardEnter';
import { SUPPORT_MOBILE, SUPPORT_TOLL_FREE, callSupportMobile, callTollFree } from '../utils/support';

const { width: SCREEN_W } = Dimensions.get('window');

const PURPLE_MAIN = colors.accent;
const PURPLE_DARK = colors.primaryDeep;
const TEXT_MUTED = colors.textMuted;

const ABOUT_HERO_IMAGE = require('../assets/about/about-hero-banner.png');

export default function AboutScreen({ onBack, onExplore }) {
  const insets = useSafeAreaInsets();

  const handleOpenPrivacy = () => {
    openPrivacyPolicy();
  };

  const handleOpenTerms = () => {
    Linking.openURL('https://evegah.cloud/terms').catch(() => {});
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Hero title="About Evegah" onBack={onBack} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 36 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Hero Banner Illustration (Matches Figma/Mockup 1:1) */}
        <Animated.View entering={cardEnter(0)} style={styles.heroWrap}>
          <Image
            source={ABOUT_HERO_IMAGE}
            style={styles.heroImg}
            contentFit="cover"
            priority="high"
          />
        </Animated.View>

        {/* 2. Key Highlights Card (3 Pillars) */}
        <Animated.View entering={cardEnter(1)} style={styles.highlightsCard}>
          {/* 100% Electric */}
          <View style={styles.pillarItem}>
            <View style={[styles.pillarIconCircle, styles.pillarGreenBg]}>
              <Ionicons name="leaf" size={20} color={colors.success} />
            </View>
            <Text style={styles.pillarTitle}>100% Electric</Text>
            <Text style={styles.pillarSub}>Zero Emissions</Text>
          </View>

          <View style={styles.pillarDivider} />

          {/* Sustainable */}
          <View style={styles.pillarItem}>
            <View style={[styles.pillarIconCircle, styles.pillarPurpleBg]}>
              <Ionicons name="flash" size={20} color={colors.violet} />
            </View>
            <Text style={styles.pillarTitle}>Sustainable</Text>
            <Text style={styles.pillarSub}>Lower CO₂</Text>
          </View>

          <View style={styles.pillarDivider} />

          {/* Accessible */}
          <View style={styles.pillarItem}>
            <View style={[styles.pillarIconCircle, styles.pillarPurpleBg]}>
              <Ionicons name="people" size={20} color={PURPLE_MAIN} />
            </View>
            <Text style={styles.pillarTitle}>Accessible</Text>
            <Text style={styles.pillarSub}>For Everyone</Text>
          </View>
        </Animated.View>

        {/* 3. Our Mission Card */}
        <Animated.View entering={cardEnter(2)} style={styles.infoCard}>
          <View style={styles.infoIconBox}>
            <MaterialCommunityIcons name="bullseye-arrow" size={28} color={colors.violet} />
          </View>
          <View style={styles.infoTextBox}>
            <Text style={styles.infoCardTitle}>Our Mission</Text>
            <Text style={styles.infoCardBody}>
              To build a smart, clean and sustainable mobility ecosystem through EV rentals.
            </Text>
          </View>
        </Animated.View>

        {/* 4. Our Vision Card */}
        <Animated.View entering={cardEnter(3)} style={styles.infoCard}>
          <View style={styles.infoIconBox}>
            <Ionicons name="eye-outline" size={26} color={colors.violet} />
          </View>
          <View style={styles.infoTextBox}>
            <Text style={styles.infoCardTitle}>Our Vision</Text>
            <Text style={styles.infoCardBody}>
              To become the most trusted and widely used EV mobility platform across cities.
            </Text>
          </View>
        </Animated.View>

        {/* 5. Our Values Section */}
        <Animated.View entering={cardEnter(4)} style={styles.valuesSection}>
          <View style={styles.valuesHeaderRow}>
            <View style={styles.purplePillIndicator} />
            <Text style={styles.valuesHeading}>Our Values</Text>
          </View>

          <View style={styles.valuesGridRow}>
            {/* Sustainability */}
            <View style={styles.valueItem}>
              <View style={styles.valueCircle}>
                <Ionicons name="leaf" size={22} color={PURPLE_MAIN} />
              </View>
              <Text style={styles.valueLabel}>Sustainability</Text>
            </View>

            {/* Safety & Trust */}
            <View style={styles.valueItem}>
              <View style={styles.valueCircle}>
                <Ionicons name="shield-checkmark" size={22} color={PURPLE_MAIN} />
              </View>
              <Text style={styles.valueLabel}>Safety & Trust</Text>
            </View>

            {/* User First */}
            <View style={styles.valueItem}>
              <View style={styles.valueCircle}>
                <Ionicons name="people" size={22} color={PURPLE_MAIN} />
              </View>
              <Text style={styles.valueLabel}>User First</Text>
            </View>

            {/* Innovation */}
            <View style={styles.valueItem}>
              <View style={styles.valueCircle}>
                <Ionicons name="flash" size={22} color={PURPLE_MAIN} />
              </View>
              <Text style={styles.valueLabel}>Innovation</Text>
            </View>
          </View>
        </Animated.View>

        {/* 6. Impact Metric Numbers */}
        <Animated.View entering={cardEnter(5)} style={styles.impactCard}>
          <View style={styles.impactCol}>
            <Text style={styles.impactNumber}>2.6L+</Text>
            <Text style={styles.impactLabel}>Green Rides</Text>
          </View>
          <View style={styles.impactDivider} />
          <View style={styles.impactCol}>
            <Text style={styles.impactNumber}>25+</Text>
            <Text style={styles.impactLabel}>Smart Zones</Text>
          </View>
          <View style={styles.impactDivider} />
          <View style={styles.impactCol}>
            <Text style={styles.impactNumber}>4.8★</Text>
            <Text style={styles.impactLabel}>Rider Rating</Text>
          </View>
        </Animated.View>

        {/* 7. Action CTA Button */}
        {onExplore && (
          <Pressable
            onPress={onExplore}
            style={({ pressed }) => [
              styles.exploreBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
          >
            <LinearGradient
              colors={[colors.primary, colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.exploreBtnGrad}
            >
              <Text style={styles.exploreBtnText}>Rent an Electric Scooter</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.white} />
            </LinearGradient>
          </Pressable>
        )}

        {/* 8. Help / Call Support */}
        <Pressable
          onPress={callTollFree}
          style={({ pressed }) => [styles.supportLinkRow, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="call-outline" size={16} color={PURPLE_MAIN} />
          <Text style={styles.supportLinkText}>
            Toll-Free 24×7 Support: {SUPPORT_TOLL_FREE}
          </Text>
        </Pressable>
        <Pressable
          onPress={callSupportMobile}
          style={({ pressed }) => [styles.supportLinkRow, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="phone-portrait-outline" size={16} color={PURPLE_MAIN} />
          <Text style={styles.supportLinkText}>
            Mobile Support: {SUPPORT_MOBILE}
          </Text>
        </Pressable>

        {/* 9. Legal & Versioning Footer */}
        <View style={styles.footerLegal}>
          <View style={styles.legalLinksRow}>
            <Pressable onPress={handleOpenPrivacy} hitSlop={8}>
              <Text style={styles.legalLinkText}>Privacy Policy</Text>
            </Pressable>
            <Text style={styles.legalDot}>•</Text>
            <Pressable onPress={handleOpenTerms} hitSlop={8}>
              <Text style={styles.legalLinkText}>Terms of Service</Text>
            </Pressable>
          </View>
          <Text style={styles.footerCopyright}>
            © {new Date().getFullYear()} Evegah Mobility Private Limited · v1.4.0
          </Text>
        </View>

        {/* Subtle decorative bottom wave accent */}
        <LinearGradient
          colors={['rgba(243, 232, 255, 0)', 'rgba(233, 213, 255, 0.45)']}
          style={styles.bottomWaveAccent}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: colors.background,
    zIndex: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  backBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  topBarTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: PURPLE_DARK,
    letterSpacing: -0.2,
  },
  topBarSpacer: {
    width: 42,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
  },
  heroWrap: {
    width: SCREEN_W,
    height: SCREEN_W * (335 / 472),
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  highlightsCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: colors.white,
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
    ...Platform.select({
      ios: {
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  pillarItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  pillarGreenBg: {
    backgroundColor: '#E8F7EE',
  },
  pillarPurpleBg: {
    backgroundColor: colors.tintStrong,
  },
  pillarTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  pillarSub: {
    fontSize: 11.5,
    color: TEXT_MUTED,
    marginTop: 2,
    textAlign: 'center',
  },
  pillarDivider: {
    width: 1,
    height: 44,
    backgroundColor: colors.surfaceAlt,
  },
  infoCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
    ...Platform.select({
      ios: {
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  infoIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.tintStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  infoTextBox: {
    flex: 1,
  },
  infoCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  infoCardBody: {
    fontSize: 13,
    color: TEXT_MUTED,
    lineHeight: 18.5,
  },
  valuesSection: {
    marginHorizontal: 16,
    marginTop: 22,
  },
  valuesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  purplePillIndicator: {
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: PURPLE_MAIN,
    marginRight: 8,
  },
  valuesHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.2,
  },
  valuesGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  valueItem: {
    alignItems: 'center',
    width: (SCREEN_W - 32) / 4 - 4,
  },
  valueCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.tintStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  valueLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textStrong,
    textAlign: 'center',
    lineHeight: 15,
  },
  impactCard: {
    marginHorizontal: 16,
    marginTop: 24,
    backgroundColor: colors.tint,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.onPrimarySoft,
  },
  impactCol: {
    flex: 1,
    alignItems: 'center',
  },
  impactNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: PURPLE_MAIN,
    letterSpacing: -0.2,
  },
  impactLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: TEXT_MUTED,
    marginTop: 2,
  },
  impactDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.onPrimarySoft,
  },
  exploreBtn: {
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: PURPLE_MAIN,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  exploreBtnGrad: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  exploreBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  supportLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    gap: 6,
  },
  supportLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: PURPLE_MAIN,
  },
  footerLegal: {
    marginTop: 22,
    alignItems: 'center',
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  legalLinkText: {
    fontSize: 12,
    color: TEXT_MUTED,
    textDecorationLine: 'underline',
  },
  legalDot: {
    fontSize: 12,
    color: colors.borderStrong,
  },
  footerCopyright: {
    fontSize: 11,
    color: colors.textSubtle,
  },
  bottomWaveAccent: {
    height: 40,
    width: '100%',
    marginTop: 16,
  },
});
