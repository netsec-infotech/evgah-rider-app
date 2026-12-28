import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AnalogClockModal, { parseOperatingHours } from './AnalogClockPicker';
import { Button, Card, Footer, Hero, Notice, Screen } from './ui';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { cleanDay, getBookingMinTime, isPastDay, isSameDay, validateBookingRange } from '../utils/bookingDateTime';
import { bookingOptions, defaultOption, dropFor, formatDay, formatTime, nextBookable, withTime } from '../utils/booking';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function monthCells(year, month) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => new Date(year, month, i + 1))];
}

export function initialBooking(zone) {
  const option = defaultOption(bookingOptions(zone));
  const pickupAt = nextBookable(Date.now() + 60 * 1000, parseOperatingHours(zone));
  return { pickupAt, dropAt: dropFor(pickupAt, option), option };
}

export default function BookingCalendar({ visible, zone, value, onConfirm, onClose, onChangeZone }) {
  const options = useMemo(() => bookingOptions(zone), [zone]);
  const op = useMemo(() => parseOperatingHours(zone), [zone]);
  const [draft, setDraft] = useState(value || initialBooking(zone));
  const [month, setMonth] = useState(() => new Date());
  const [clock, setClock] = useState(null);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    const base = value && value.pickupAt >= Date.now() - 60000 ? value : initialBooking(zone);
    const option = options.find((o) => o.id === base.option?.id) || defaultOption(options);
    const next = option.id === base.option?.id ? { ...base, option } : { ...base, option, dropAt: dropFor(base.pickupAt, option) };
    setDraft(next);
    setMonth(new Date(next.pickupAt));
    setPickingEnd(false);
    setError('');
    // Reset only when the sheet opens.
  }, [visible]);

  const { pickupAt, dropAt, option } = draft;
  const fixed = Boolean(option?.days);
  const year = month.getFullYear();
  const mon = month.getMonth();
  const today = new Date();
  const canPrev = year > today.getFullYear() || (year === today.getFullYear() && mon > today.getMonth());
  const cells = monthCells(year, mon);
  const startDay = cleanDay(pickupAt).getTime();
  const endDay = cleanDay(dropAt).getTime();

  const update = (next) => {
    setError('');
    setDraft((cur) => ({ ...cur, ...next }));
  };

  const selectOption = (o) => {
    setPickingEnd(false);
    update({ option: o, dropAt: dropFor(pickupAt, o) });
  };

  const selectDay = (day) => {
    const p = new Date(pickupAt);
    const d = new Date(dropAt);
    if (!fixed && pickingEnd && day.getTime() >= startDay) {
      let end = withTime(day, d.getHours(), d.getMinutes());
      if (end <= pickupAt) end = pickupAt + 2 * 3600 * 1000;
      setPickingEnd(false);
      update({ dropAt: end });
      return;
    }
    let start = withTime(day, p.getHours(), p.getMinutes());
    if (start < Date.now()) start = nextBookable(Date.now() + 60000, op);
    const span = Math.max(3600 * 1000, dropAt - pickupAt);
    update({ pickupAt: start, dropAt: fixed ? dropFor(start, option) : start + span });
    if (!fixed) setPickingEnd(true);
  };

  const confirm = () => {
    const check = validateBookingRange({
      pickupDay: new Date(pickupAt),
      pickupTime: formatTime(pickupAt),
      dropDay: new Date(dropAt),
      dropTime: formatTime(dropAt),
    });
    if (!check.valid) return setError(check.error);
    if (dropAt <= pickupAt) return setError('Return time must be after pickup time.');
    onConfirm?.(draft);
    onClose?.();
  };

  const minTime = clock === 'drop'
    ? getBookingMinTime({ isToday: isSameDay(dropAt, today), isSameDayAsPickup: isSameDay(pickupAt, dropAt), pickupTime: formatTime(pickupAt) })
    : getBookingMinTime({ isToday: isSameDay(pickupAt, today) });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <Screen
        hero={
          <Hero title="Date & time" subtitle={zone?.fullLabel || zone?.name} onBack={onClose}
            right={onChangeZone ? (
              <Pressable onPress={onChangeZone} style={styles.changeZone}>
                <Ionicons name="location-outline" size={14} color={colors.white} />
                <Text style={styles.changeZoneText}>Change</Text>
              </Pressable>
            ) : null}
          />
        }
        footer={<Footer><Button title="Confirm date & time" icon="checkmark" onPress={confirm} /></Footer>}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }}>
          {options.map((o) => {
            const on = o.id === option?.id;
            return (
              <Pressable key={o.id} onPress={() => selectOption(o)} style={[styles.option, on && styles.optionOn]}>
                <Text style={[styles.optionLabel, on && { color: colors.white }]}>{o.label}</Text>
                <Text style={[styles.optionSub, on && { color: colors.onPrimarySoft }]}>{o.sub}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Card style={{ gap: spacing.sm }}>
          <View style={styles.monthRow}>
            <Pressable disabled={!canPrev} hitSlop={8} onPress={() => setMonth(new Date(year, mon - 1, 1))} style={[styles.nav, !canPrev && { opacity: 0.3 }]}>
              <Ionicons name="chevron-back" size={18} color={colors.primary} />
            </Pressable>
            <Text style={typography.h3}>{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
            <Pressable hitSlop={8} onPress={() => setMonth(new Date(year, mon + 1, 1))} style={styles.nav}>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {WEEKDAYS.map((w, i) => <Text key={i} style={styles.weekday}>{w}</Text>)}
            {cells.map((day, i) => {
              if (!day) return <View key={`e${i}`} style={styles.cell} />;
              const t = day.getTime();
              const past = isPastDay(day);
              const edge = t === startDay || t === endDay;
              const inside = t > startDay && t < endDay;
              return (
                <Pressable key={t} disabled={past} onPress={() => selectDay(day)} style={[styles.cell, inside && styles.cellIn]}>
                  <View style={[styles.dot, edge && styles.dotOn]}>
                    <Text style={[styles.dayText, past && { color: colors.borderStrong }, inside && { color: colors.accent }, edge && { color: colors.white }]}>
                      {day.getDate()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {!fixed ? <Text style={typography.small}>{pickingEnd ? 'Now choose your return date.' : 'Choose your pickup date.'}</Text> : null}
        </Card>

        <View style={styles.times}>
          <TimeBox label="Pickup" value={pickupAt} onPress={() => setClock('pickup')} />
          <TimeBox label="Return" value={dropAt} locked={fixed} onPress={() => setClock('drop')} />
        </View>
        <Text style={typography.small}>Zone hours: {op.label}</Text>
        {error ? <Notice tone="error" text={error} /> : null}
      </Screen>

      <AnalogClockModal
        visible={clock !== null}
        title={clock === 'drop' ? 'Return time' : 'Pickup time'}
        operatingHours={zone}
        minTime={minTime}
        initialTime={formatTime(clock === 'drop' ? dropAt : pickupAt)}
        onClose={() => setClock(null)}
        onConfirm={({ hour24, minute }) => {
          if (clock === 'drop') {
            update({ dropAt: withTime(dropAt, hour24, minute) });
          } else {
            const start = withTime(pickupAt, hour24, minute);
            const end = fixed ? dropFor(start, option) : dropAt <= start ? start + 2 * 3600 * 1000 : dropAt;
            update({ pickupAt: start, dropAt: end });
          }
        }}
      />
    </Modal>
  );
}

function TimeBox({ label, value, onPress, locked }) {
  return (
    <Pressable disabled={locked} onPress={onPress} style={[styles.timeBox, locked && { backgroundColor: colors.surfaceAlt }]}>
      <View style={styles.timeHead}>
        <Ionicons name={locked ? 'lock-closed-outline' : 'time-outline'} size={14} color={colors.accent} />
        <Text style={typography.label}>{label.toUpperCase()}</Text>
      </View>
      <Text style={styles.timeValue}>{formatTime(value)}</Text>
      <Text style={typography.caption}>{formatDay(value)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  changeZone: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.glass, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 7 },
  changeZoneText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 12 },
  option: { minWidth: 92, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  optionOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  optionSub: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted, marginTop: 2 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: "14.28%", textAlign: 'center', fontFamily: fonts.bold, fontSize: 11, color: colors.textSubtle, paddingVertical: 6 },
  cell: { width: "14.28%", height: 42, alignItems: 'center', justifyContent: 'center' },
  cellIn: { backgroundColor: colors.tintStrong },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: colors.primary },
  dayText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  times: { flexDirection: 'row', gap: spacing.md },
  timeBox: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.tintBorder, padding: spacing.md, gap: 2 },
  timeHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeValue: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.primary, marginTop: 4 },
});
