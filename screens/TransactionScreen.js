import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Footer, Hero, Screen, StateView, ui } from '../components/ui';
import { ReceiptModal } from '../components/Receipt';
import { Text } from '../theme/Text';
import { colors, fonts, spacing, typography } from '../theme';
import { callTollFree } from '../utils/support';

export default function TransactionScreen({ tx, onBack }) {
  const [copied, setCopied] = useState(null);
  const [receiptId, setReceiptId] = useState(null);

  if (!tx) {
    return (
      <Screen hero={<Hero title="Transaction" onBack={onBack} />}>
        <StateView title="No transaction selected" action="Go back" onAction={onBack} />
      </Screen>
    );
  }

  const copy = async (value) => {
    await Clipboard.setStringAsync(String(value));
    setCopied(value);
    setTimeout(() => setCopied(null), 1500);
  };

  const rows = [
    ['Date', tx.date],
    ['Status', tx.status],
    ['Payment method', tx.method],
    ['Transaction ID', tx.id, true],
    ['Booking', tx.booking, true],
  ].filter(([, v]) => v);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        hero={<Hero kicker="Transaction" title={tx.title} onBack={onBack} />}
        footer={<Footer><Button title="View receipt" icon="receipt-outline" onPress={() => setReceiptId(tx.receiptId || tx.booking || tx.id)} /></Footer>}
      >
        <Card style={styles.head}>
          <View style={[styles.icon, { backgroundColor: tx.credit ? colors.successBg : colors.tint }]}>
            <Ionicons name={tx.credit ? 'arrow-down' : 'arrow-up'} size={24} color={tx.credit ? colors.success : colors.accent} />
          </View>
          <Text style={[styles.amount, tx.credit && { color: colors.success }]}>{tx.amount}</Text>
          {tx.detail ? <Text style={[typography.small, { textAlign: 'center' }]}>{tx.detail}</Text> : null}
        </Card>
        <Card style={{ gap: spacing.md }}>
          {rows.map(([label, value, copyable]) => (
            <View key={label} style={[ui.between, { gap: spacing.md }]}>
              <Text style={typography.body}>{label}</Text>
              <Pressable disabled={!copyable} onPress={() => copy(value)} style={styles.value}>
                <Text style={[typography.bodyStrong, { flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
                {copyable ? <Ionicons name={copied === value ? 'checkmark' : 'copy-outline'} size={14} color={colors.accent} /> : null}
              </Pressable>
            </View>
          ))}
        </Card>
        <Button title="Need help with this payment?" icon="call-outline" variant="outline" onPress={callTollFree} />
      </Screen>
      <ReceiptModal id={receiptId} source={tx.receiptSource || 'wallet'} onClose={() => setReceiptId(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  amount: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.primary },
  value: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
});
