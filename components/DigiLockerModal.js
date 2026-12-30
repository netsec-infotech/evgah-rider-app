import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Loading, StateView } from './ui';
import { Text } from '../theme/Text';
import { colors, spacing, typography } from '../theme';
import { fetchDigiLockerStatus } from '../services/api';
import { isCallbackUrl } from '../utils/kyc';

const IDLE_POLL_MS = 4000;
const CALLBACK_POLL_MS = 1500;
const CALLBACK_TIMEOUT_MS = 60000;

export default function DigiLockerModal({ session, onResult, onCancel }) {
  const insets = useSafeAreaInsets();
  const [callbackDone, setCallbackDone] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const callbackSeen = useRef(false);
  const callbackAt = useRef(0);
  const done = useRef(false);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const sessionId = session?.sessionId;
  const callbackUrl = session?.callbackUrl;

  useEffect(() => {
    if (!sessionId) return undefined;
    let active = true;
    let timer;
    done.current = false;
    callbackSeen.current = false;
    callbackAt.current = 0;
    setCallbackDone(false);
    setLoadError('');

    const finish = (result) => {
      if (!active || done.current) return;
      done.current = true;
      resultRef.current(result);
    };

    const tick = async () => {
      try {
        const status = await fetchDigiLockerStatus(sessionId);
        if (status?.state && status.state !== 'pending') {
          finish(status);
          return;
        }
      } catch (err) {
        if (err?.status === 404 || err?.status === 410) {
          finish({ state: 'expired', error: err.message });
          return;
        }
      }
      if (!active) return;
      if (callbackAt.current && Date.now() - callbackAt.current > CALLBACK_TIMEOUT_MS) {
        finish({ state: 'failed', error: 'DigiLocker is taking too long to respond. Please try again.' });
        return;
      }
      timer = setTimeout(tick, callbackAt.current ? CALLBACK_POLL_MS : IDLE_POLL_MS);
    };
    timer = setTimeout(tick, IDLE_POLL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sessionId]);

  const markCallback = () => {
    if (callbackAt.current) return;
    callbackAt.current = Date.now();
    setCallbackDone(true);
  };

  const cancel = () => {
    if (callbackAt.current) return;
    done.current = true;
    onCancel();
  };

  return (
    <Modal visible={Boolean(session)} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={cancel}>
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <IconButton icon="close" label="Cancel DigiLocker" light onPress={cancel} />
          <Text style={typography.h3}>DigiLocker</Text>
        </View>
        <View style={{ flex: 1 }}>
          {session && !loadError ? (
            <WebView
              key={reloadKey}
              source={{ uri: session.authorizationUrl }}
              style={{ flex: 1 }}
              incognito
              cacheEnabled={false}
              setSupportMultipleWindows={false}
              startInLoadingState
              renderLoading={() => <View style={styles.overlay}><ActivityIndicator color={colors.violet} size="large" /></View>}
              onNavigationStateChange={(nav) => {
                if (isCallbackUrl(nav.url, callbackUrl)) {
                  callbackSeen.current = true;
                  if (!nav.loading) markCallback();
                } else if (callbackSeen.current) {
                  markCallback();
                }
              }}
              onLoadEnd={(e) => {
                if (isCallbackUrl(e.nativeEvent.url, callbackUrl) || callbackSeen.current) markCallback();
              }}
              onHttpError={(e) => {
                if (isCallbackUrl(e.nativeEvent.url, callbackUrl)) markCallback();
              }}
              onError={(e) => {
                if (isCallbackUrl(e.nativeEvent.url, callbackUrl) || callbackSeen.current) {
                  markCallback();
                  return;
                }
                setLoadError(e.nativeEvent.description || 'Could not open DigiLocker.');
              }}
            />
          ) : null}
          {loadError ? (
            <View style={styles.overlay}>
              <StateView tone="error" icon="cloud-offline-outline" title="Couldn't open DigiLocker" message={loadError} action="Try again" onAction={() => { setLoadError(''); setReloadKey((k) => k + 1); }} />
            </View>
          ) : null}
          {callbackDone ? (
            <View style={styles.overlay}><Loading label="Fetching your documents from DigiLocker" /></View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
});
