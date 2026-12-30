import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../theme/Text';
import { colors, fonts, gradients, radii, shadows, spacing, typography } from '../theme';
import { localVehicleImage } from '../services/fleet';

export function VehicleImage({ vehicle, source, style }) {
  const [failed, setFailed] = useState(false);
  const fallback = vehicle?.fallbackImage || localVehicleImage(vehicle?.name);
  return (
    <Image
      source={failed ? fallback : source || vehicle?.image || fallback}
      style={style}
      contentFit="contain"
      onError={() => setFailed(true)}
    />
  );
}

export default function VehicleCard({ vehicle, onPress, compact = false }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, compact && styles.compact, pressed && { opacity: 0.88 }]}>
      <LinearGradient colors={gradients.soft} style={[styles.stage, compact && styles.stageCompact]}>
        <VehicleImage vehicle={vehicle} style={styles.image} />
        {vehicle.availableCount ? (
          <View style={styles.count}>
            <Text style={styles.countText}>{vehicle.availableCount} available</Text>
          </View>
        ) : null}
      </LinearGradient>
      <View style={styles.body}>
        <Text style={typography.h3} numberOfLines={1}>{vehicle.name}</Text>
        <Text style={typography.small} numberOfLines={1}>{vehicle.edition || vehicle.tag}</Text>
        {!compact ? (
          <View style={styles.specs}>
            {vehicle.range ? <Spec icon="battery-charging-outline" text={vehicle.range} /> : null}
            {vehicle.speed ? <Spec icon="speedometer-outline" text={String(vehicle.speed)} /> : null}
          </View>
        ) : null}
        <View style={styles.foot}>
          <View style={{ flex: 1 }}>
            <Text style={styles.price} numberOfLines={1}>{vehicle.price}</Text>
            {vehicle.emi ? <Text style={typography.caption} numberOfLines={1}>{vehicle.emi}</Text> : null}
          </View>
          <View style={styles.go}>
            <Ionicons name="arrow-forward" size={16} color={colors.white} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function Spec({ icon, text }) {
  return (
    <View style={styles.spec}>
      <Ionicons name={icon} size={13} color={colors.accent} />
      <Text style={styles.specText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.xxl, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft, ...shadows.card },
  compact: { width: 220 },
  stage: { height: 170, alignItems: 'center', justifyContent: 'center' },
  stageCompact: { height: 120 },
  image: { width: '78%', height: '86%' },
  count: { position: 'absolute', top: 10, left: 10, backgroundColor: colors.successBg, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 3 },
  countText: { fontFamily: fonts.bold, fontSize: 11, color: colors.successStrong },
  body: { padding: spacing.lg, gap: 2 },
  specs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  spec: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.tint, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 4 },
  specText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.primary },
  foot: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, gap: spacing.sm },
  price: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.primary },
  go: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
