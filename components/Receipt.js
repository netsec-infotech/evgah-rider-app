import { useCallback, useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Footer, Hero, Loading, Notice, Screen, StateView, ui } from './ui';
import { Text } from '../theme/Text';
import { colors, fonts, radii, spacing, typography } from '../theme';
import { downloadReceipt, fetchReceipt, shareReceipt } from '../services/receipts';
import { money } from '../utils/receipt';

function when(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function useReceipt(id, { retries = 0, source } = {}) {
  const [state, setState] = useState({ status: 'loading', receipt: null, error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading', receipt: null, error: '' });
    (async () => {
      for (let i = 0; ; i += 1) {
        try {
          const receipt = await fetchReceipt(id, source);
          if (alive) setState({ status: 'ready', receipt, error: '' });
          return;
        } catch (err) {
          if (!alive) return;
          if (err?.status === 404 && i < retries) {
            await new Promise((r) => setTimeout(r, 2000));
            continue;
          }
          setState({ status: 'error', receipt: null, error: err?.message || 'Could not load the receipt.' });
          return;
        }
      }
    })();
    return () => { alive = false; };
  }, [id, source, retries, attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  return { ...state, reload };
}

export function ReceiptDownloadButton({ id, source, variant = 'primary', title = 'Download receipt' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const uri = await downloadReceipt(id, source);
      await shareReceipt(uri);
    } catch (err) {
      setError(err?.message || 'Could not download the receipt.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: spacing.sm }}>
      {error ? <Notice tone="error" text={error} /> : null}
      <Button title={title} icon="download-outline" variant={variant} loading={busy} disabled={!id} onPress={run} />
    </View>
  );
}

export function ReceiptView({ receipt }) {
  const paid = /paid|success|complete/i.test(receipt.paymentStatus);
  const details = [
    ['Rider', receipt.customer],
    ['Rider ID', receipt.riderId],
    ['Mobile', receipt.mobile],
    ['Ride', receipt.rideId !== receipt.number ? receipt.rideId : ''],
    ['Vehicle', [receipt.vehicle, receipt.vehicleNumber].filter(Boolean).join(' · ')],
    ['Plan', receipt.plan],
    ['Zone', receipt.zone],
    ['Pickup', when(receipt.pickupTime)],
    ['Return', when(receipt.dropTime)],
    ['Duration', receipt.duration],
    ['Payment method', receipt.paymentMode],
    ['Transaction', receipt.transactionId],
  ].filter(([, v]) => v);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: paid ? colors.successBg : colors.warningBg }]}>
          <Ionicons name={paid ? 'checkmark-circle' : 'time'} size={26} color={paid ? colors.success : colors.warning} />
        </View>
        <Text style={typography.label}>{receipt.kind.toUpperCase()}</Text>
        <Text style={styles.total}>{money(receipt.total)}</Text>
        {receipt.paymentStatus ? (
          <View style={[styles.pill, { backgroundColor: paid ? colors.successBg : colors.warningBg }]}>
            <Text style={[styles.pillText, { color: paid ? colors.successStrong : colors.warningStrong }]}>{receipt.paymentStatus}</Text>
          </View>
        ) : null}
        <Text style={typography.small}>{[receipt.number && `#${receipt.number}`, when(receipt.date)].filter(Boolean).join(' · ')}</Text>
      </View>

      {details.length ? (
        <View style={styles.section}>
          {details.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text style={typography.small}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.dash} />

      <View style={styles.section}>
        {receipt.items.map((item, i) => (
          <View key={`${item.label}-${i}`} style={styles.row}>
            <Text style={[typography.body, { flex: 1 }]}>{item.label}</Text>
            <Text style={[styles.value, item.amount < 0 && { color: colors.success }]}>{item.display || money(item.amount)}</Text>
          </View>
        ))}
        <View style={ui.divider} />
        <View style={styles.row}>
          <Text style={typography.h3}>Total</Text>
          <Text style={[typography.h3, { color: colors.primary }]}>{money(receipt.total)}</Text>
        </View>
        {receipt.paid != null ? (
          <View style={styles.row}>
            <Text style={typography.small}>Amount paid</Text>
            <Text style={styles.value}>{money(receipt.paid)}</Text>
          </View>
        ) : null}
        {receipt.outstanding > 0 ? (
          <View style={styles.row}>
            <Text style={typography.small}>Outstanding</Text>
            <Text style={[styles.value, { color: colors.danger }]}>{money(receipt.outstanding)}</Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export function ReceiptLoader({ id, source, retries }) {
  const r = useReceipt(id, { retries, source });
  if (r.status === 'loading') return <Loading label="Loading receipt…" />;
  if (r.status === 'error') {
    return <Card><StateView tone="error" icon="receipt-outline" title="Receipt unavailable" message={r.error} action="Try again" onAction={r.reload} /></Card>;
  }
  return <ReceiptView receipt={r.receipt} />;
}

export function ReceiptModal({ id, source, onClose }) {
  return (
    <Modal visible={Boolean(id)} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      {id ? (
        <Screen
          hero={<Hero title="Payment receipt" subtitle={`#${id}`} onBack={onClose} />}
          footer={<Footer><ReceiptDownloadButton id={id} source={source} /></Footer>}
        >
          <ReceiptLoader id={id} source={source} />
        </Screen>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  head: { alignItems: 'center', gap: 6 },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  total: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.primary },
  pill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontFamily: fonts.bold, fontSize: 11 },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  value: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, flexShrink: 1, textAlign: 'right' },
  dash: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
});
