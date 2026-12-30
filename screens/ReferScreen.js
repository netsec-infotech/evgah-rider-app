import { useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import KeyboardForm, { useFormField } from '../components/KeyboardForm';
import { Button, Card, Hero, Loading, Notice, StateView, ui } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { applyReferralCode, fetchReferral, isMissingEndpoint, redeemReferralPoints, shortDate, unwrap } from '../services/api';

const n = (v) => Number(v) || 0;

function ActionForm({ title, hint, placeholder, button, keyboardType, autoCapitalize, transform, validate, onSubmit }) {
  const field = useFormField();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async () => {
    const problem = validate(value);
    if (problem) {
      setMsg({ tone: 'error', text: problem });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const text = await onSubmit(value);
      setValue('');
      setMsg({ tone: 'success', text });
    } catch (err) {
      setMsg({ tone: 'error', text: isMissingEndpoint(err) ? 'This feature is not available yet.' : err?.message || 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: spacing.md }}>
      <View ref={field.ref} collapsable={false} style={{ gap: spacing.md }}>
        <View style={{ gap: 2 }}>
          <Text style={typography.h3}>{title}</Text>
          <Text style={typography.small}>{hint}</Text>
        </View>
        <View style={styles.formRow}>
          <TextInput
            value={value}
            onChangeText={(t) => setValue(transform(t))}
            placeholder={placeholder}
            placeholderTextColor={colors.textSubtle}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoCorrect={false}
            onFocus={field.onFocus}
            onSubmitEditing={submit}
            style={[ui.input, { flex: 1 }]}
          />
          <Button title={button} onPress={submit} loading={busy} disabled={!value} />
        </View>
        {msg ? <Notice tone={msg.tone} text={msg.text} /> : null}
      </View>
    </Card>
  );
}

export default function ReferScreen({ onBack, phone, name }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetchReferral(phone, name);
      // Older backends return placeholder referral data without these fields.
      if (!res || typeof res.canApplyCode !== 'boolean' || !res.referralCode) {
        setState('unavailable');
        return;
      }
      setData(res);
      setState('ready');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        setState('unavailable');
        return;
      }
      setError(err?.message || 'Could not load referrals.');
      setState((s) => (s === 'ready' ? s : 'error'));
    }
  }, [phone, name]);

  useEffect(() => { load(); }, [load]);

  const copy = async () => {
    await Clipboard.setStringAsync(data.referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = () => {
    const bonus = n(data.friendGets) ? ` and get ${n(data.friendGets)} points` : '';
    Share.share({ message: `Ride electric with Evegah. Use my referral code ${data.referralCode}${bonus}.` }).catch(() => {});
  };

  const available = n(data?.availablePoints);
  const history = Array.isArray(data?.history) ? data.history : [];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Hero title="Refer & earn" subtitle="Invite friends to ride with Evegah" onBack={onBack} />
      <KeyboardForm>
        {state === 'loading' ? <Loading label="Loading your referral details" /> : null}
        {state === 'unavailable' ? (
          <StateView icon="people-outline" title="Referrals are unavailable" message="The referral program isn't available right now. Please check back later." action="Try again" onAction={() => { setState('loading'); load(); }} />
        ) : null}
        {state === 'error' ? (
          <StateView tone="error" icon="cloud-offline-outline" title="Couldn't load referrals" message={error} action="Try again" onAction={() => { setState('loading'); load(); }} />
        ) : null}
        {state === 'ready' && data ? (
          <>
            <Card style={{ gap: spacing.md }}>
              <Text style={typography.label}>YOUR REFERRAL CODE</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Copy referral code" onPress={copy} style={styles.codeBox}>
                <Text style={styles.code} numberOfLines={1} adjustsFontSizeToFit>{data.referralCode}</Text>
                <View style={styles.copy}>
                  <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={colors.accent} />
                  <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
                </View>
              </Pressable>
              <Text style={typography.small}>
                You earn {n(data.perFriendEarn)} points for each friend who joins, and your friend gets {n(data.friendGets)} points.
              </Text>
              <Button title="Invite friends" icon="share-social-outline" onPress={share} />
            </Card>

            <View style={styles.grid}>
              {[
                ['Available', available],
                ['Friends joined', n(data.friendsJoined)],
                ['Total earned', n(data.totalEarned)],
                ['Redeemed', n(data.pointsRedeemed)],
              ].map(([label, value]) => (
                <Card key={label} style={styles.tile}>
                  <Text style={typography.h2}>{value.toLocaleString('en-IN')}</Text>
                  <Text style={typography.caption}>{label}</Text>
                </Card>
              ))}
            </View>

            {applied ? <Notice tone="success" text={applied} /> : null}
            {data.canApplyCode ? (
              <ActionForm
                title="Have a friend's code?"
                hint="Apply it to claim your welcome bonus."
                placeholder="Enter code"
                button="Apply"
                autoCapitalize="characters"
                transform={(t) => t.replace(/\s/g, '').toUpperCase()}
                validate={(v) => (!v ? 'Enter a referral code.' : v === data.referralCode ? "You can't use your own code." : '')}
                onSubmit={async (v) => {
                  const res = await applyReferralCode(phone, v);
                  const text = res?.message || `Code applied${res?.bonusPoints ? `. You earned ${res.bonusPoints} points.` : '.'}`;
                  setApplied(text);
                  await load();
                  return text;
                }}
              />
            ) : data.referredBy ? (
              <Notice text={`You joined with referral code ${typeof data.referredBy === 'object' ? data.referredBy.referralCode || data.referredBy.name || '' : data.referredBy}.`} />
            ) : null}

            {available > 0 ? (
              <ActionForm
                title="Redeem points"
                hint={`You have ${available.toLocaleString('en-IN')} points available.`}
                placeholder="Points"
                button="Redeem"
                keyboardType="number-pad"
                transform={(t) => t.replace(/\D/g, '')}
                validate={(v) => {
                  const pts = parseInt(v, 10);
                  if (!pts) return 'Enter how many points to redeem.';
                  if (pts > available) return `You can redeem up to ${available} points.`;
                  return '';
                }}
                onSubmit={async (v) => {
                  const res = await redeemReferralPoints(phone, parseInt(v, 10), 'Ride credit');
                  unwrap(res);
                  await load();
                  return res?.message || `Redeemed ${res?.redeemedPoints || v} points.`;
                }}
              />
            ) : null}

            <Text style={typography.h3}>History</Text>
            {history.length ? (
              <Card style={{ paddingVertical: spacing.xs }}>
                {history.map((h, i) => {
                  const redeem = h.type === 'redeem';
                  const pts = typeof h.points === 'number' ? `${redeem ? '−' : '+'}${Math.abs(h.points)}` : String(h.points ?? '');
                  return (
                    <View key={h.id ?? i} style={[styles.history, i < history.length - 1 && styles.historyBorder]}>
                      <View style={[styles.historyIcon, redeem && { backgroundColor: colors.surfaceAlt }]}>
                        <Ionicons name={redeem ? 'arrow-up' : 'arrow-down'} size={16} color={redeem ? colors.textMuted : colors.successStrong} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={typography.bodyStrong}>{h.title}</Text>
                        {h.date ? <Text style={typography.caption}>{shortDate(h.date)}</Text> : null}
                      </View>
                      <Text style={[typography.bodyStrong, { color: redeem ? colors.textMuted : colors.successStrong }]}>{pts}</Text>
                    </View>
                  );
                })}
              </Card>
            ) : (
              <Card><Text style={typography.small}>No referral activity yet. Share your code to get started.</Text></Card>
            )}
          </>
        ) : null}
      </KeyboardForm>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  codeBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.violetSoft, backgroundColor: colors.tint, borderRadius: radii.lg, padding: spacing.lg },
  code: { flex: 1, fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.primary },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexGrow: 1, flexBasis: '45%', padding: spacing.md, gap: 2 },
  formRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  history: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  historyBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  historyIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' },
});
