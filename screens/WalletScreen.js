import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Hero, Loading, Notice, Screen, SectionTitle, StateView, TabBar, ui } from '../components/ui';
import { Text, TextInput } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { apiGet, apiPost, getApiBase, last10, rupee, shortDate } from '../services/api';
import { SUPPORT_TOLL_FREE, callTollFree } from '../utils/support';

const AMOUNTS = [100, 250, 500, 1000];
const money = (v) => `₹${(Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function mapTx(item) {
  const kind = String(item.type || '').toLowerCase();
  const credit = kind === 'credit' || kind.includes('add');
  const id = String(item.transaction_id || item.id);
  const booking = id.match(/^(RES|DEP)-(.+)$/)?.[2] || '';
  return {
    id,
    booking,
    receiptId: booking || id,
    receiptSource: booking ? 'reservation' : 'wallet',
    title: item.title || (credit ? 'Credit' : 'Debit'),
    detail: item.subtitle || '',
    date: item.created_at ? shortDate(item.created_at) : '',
    amount: rupee(item.amount, credit),
    credit,
    method: item.payment_method || '',
    status: item.status || '',
  };
}

export default function WalletScreen({ onOpenHome, onOpenMyRide, onOpenScan, onOpenProfile, onOffers, onOpenTx, phone, name }) {
  const insets = useSafeAreaInsets();
  const mobile = last10(phone);
  const [balance, setBalance] = useState(null);
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [sheet, setSheet] = useState(false);
  const [amount, setAmount] = useState('250');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const load = useCallback(async () => {
    if (!mobile) {
      setError('Sign in again to see your wallet.');
      setStatus('error');
      return;
    }
    try {
      const [bal, tx] = await Promise.all([
        apiGet(`/wallet/balance?mobile=${mobile}`, { forceRefresh: true }),
        apiGet(`/wallet/transactions?mobile=${mobile}`, { forceRefresh: true }),
      ]);
      setBalance(bal?.data || null);
      setRows((tx?.data || []).map(mapTx));
      setStatus('ready');
    } catch (err) {
      setError(err?.message || 'Could not load your wallet.');
      setStatus('error');
    }
  }, [mobile]);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => sub.remove();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const value = Math.round(Number(amount) || 0);

  const addMoney = async () => {
    if (value <= 0) return;
    setPaying(true);
    setPayError('');
    try {
      const res = await apiPost('/payments/payu/initiate', {
        amount: value,
        mobile,
        phone: mobile,
        rider_name: name || 'Evegah Rider',
        email: `rider_${mobile}@evegah.com`,
        purpose: 'wallet',
      });
      const txn = res?.data?.txnid || res?.data?.tx_id || res?.data?.txn_id;
      const url = res?.data?.checkout_url || (txn ? `${getApiBase()}/payments/payu/checkout/${txn}` : null);
      if (!url) throw new Error(res?.message || 'Could not start the payment.');
      await Linking.openURL(url);
      setSheet(false);
    } catch (err) {
      setPayError(err?.message || 'Could not start the payment.');
    } finally {
      setPaying(false);
    }
  };

  const withdraw = () =>
    Alert.alert('Withdrawals', `In-app withdrawals aren't available yet. Call support at ${SUPPORT_TOLL_FREE} to withdraw your balance.`, [
      { text: 'Close', style: 'cancel' },
      { text: 'Call support', onPress: callTollFree },
    ]);

  const visible = rows.filter((r) => filter === 'all' || (filter === 'credit' ? r.credit : !r.credit));

  return (
    <View style={{ flex: 1 }}>
      <Screen
        withTabBar
        refreshing={refreshing}
        onRefresh={refresh}
        hero={
          <Hero kicker="Evegah wallet" title="Wallet">
            <View style={styles.glass}>
              <View style={{ flex: 1.3 }}>
                <Text style={styles.glassLabel}>Total balance</Text>
                <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>{balance ? money(balance.total_balance) : '—'}</Text>
              </View>
              <View style={styles.glassDiv} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{balance ? money(balance.main_balance) : '—'}</Text>
                <Text style={styles.glassLabel}>Main</Text>
              </View>
              <View style={styles.glassDiv} />
              <View style={styles.stat}>
                <Text style={[styles.statValue, { color: colors.lime }]}>{balance ? money(balance.bonus_balance) : '—'}</Text>
                <Text style={styles.glassLabel}>Bonus</Text>
              </View>
            </View>
          </Hero>
        }
      >
        <View style={styles.actions}>
          <Action icon="add" label="Add money" primary onPress={() => { setPayError(''); setSheet(true); }} />
          <Action icon="arrow-up" label="Withdraw" onPress={withdraw} />
          <Action icon="pricetag-outline" label="Offers" onPress={onOffers} />
        </View>

        <SectionTitle title="Transactions" />
        <View style={styles.filters}>
          {[['all', 'All'], ['credit', 'Credits'], ['debit', 'Debits']].map(([id, label]) => (
            <Chip key={id} label={label} active={filter === id} onPress={() => setFilter(id)} />
          ))}
        </View>

        {status === 'loading' ? <Loading label="Loading wallet…" /> : null}
        {status === 'error' ? <StateView tone="error" icon="cloud-offline-outline" title="Couldn't load wallet" message={error} action="Try again" onAction={() => { setStatus('loading'); load(); }} /> : null}
        {status === 'ready' && !visible.length ? <StateView icon="wallet-outline" title="No transactions yet" message="Your top-ups and ride payments will appear here." /> : null}

        {status === 'ready' ? visible.map((tx) => (
          <Pressable key={tx.id} onPress={() => onOpenTx?.(tx)} style={({ pressed }) => pressed && { opacity: 0.85 }}>
            <Card style={styles.tx}>
              <View style={[styles.txIcon, { backgroundColor: tx.credit ? colors.successBg : colors.tint }]}>
                <Ionicons name={tx.credit ? 'arrow-down' : 'arrow-up'} size={18} color={tx.credit ? colors.success : colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={typography.bodyStrong} numberOfLines={1}>{tx.title}</Text>
                <Text style={typography.small} numberOfLines={1}>{[tx.date, tx.detail].filter(Boolean).join(' · ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={[styles.txAmount, tx.credit && { color: colors.success }]}>{tx.amount}</Text>
                {tx.status ? <Text style={typography.caption}>{tx.status}</Text> : null}
              </View>
            </Card>
          </Pressable>
        )) : null}
      </Screen>

      <TabBar active="wallet" handlers={{ home: onOpenHome, rides: onOpenMyRide, scan: onOpenScan, profile: onOpenProfile }} />

      <Modal visible={sheet} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setSheet(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheet(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
            <Text style={typography.h2}>Add money</Text>
            <Text style={typography.small}>You'll complete the payment securely with PayU.</Text>
            <View style={styles.filters}>
              {AMOUNTS.map((a) => <Chip key={a} label={`₹${a}`} active={value === a} onPress={() => setAmount(String(a))} />)}
            </View>
            <TextInput value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="Enter amount" placeholderTextColor={colors.textSubtle} style={ui.input} />
            {payError ? <Notice tone="error" text={payError} /> : null}
            <Button title={`Add ${money(value)}`} onPress={addMoney} loading={paying} disabled={value <= 0} />
            <Button title="Cancel" variant="outline" onPress={() => setSheet(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Action({ icon, label, onPress, primary }) {
  return (
    <Pressable onPress={onPress} style={[styles.action, primary && styles.actionPrimary]}>
      <Ionicons name={icon} size={20} color={primary ? colors.white : colors.accent} />
      <Text style={[styles.actionText, primary && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glass: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassBorder, borderRadius: radii.xl, padding: spacing.md },
  glassLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.onPrimaryMuted },
  total: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.white },
  glassDiv: { width: 1, height: 32, backgroundColor: colors.glassBorder, marginHorizontal: spacing.sm },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.white },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft },
  actionPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textStrong },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tx: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.xl },
  txIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  txAmount: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text },
  backdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radii.hero, borderTopRightRadius: radii.hero, padding: spacing.xl, gap: spacing.md },
});
