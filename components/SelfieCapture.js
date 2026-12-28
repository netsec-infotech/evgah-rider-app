import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, Loading, Notice, StateView } from './ui';
import { Text } from '../theme/Text';
import { colors, fonts, spacing } from '../theme';
import { isValidSelfie } from '../utils/kyc';

function discard(uri) {
  if (!uri || !uri.startsWith('file:')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (_) {}
}

async function compressSelfie(photo) {
  const attempts = [[900, 0.7], [720, 0.5], [540, 0.4]];
  try {
    for (const [maxSide, compress] of attempts) {
      const context = ImageManipulator.manipulate(photo.uri);
      const w = photo.width || 0;
      const h = photo.height || 0;
      if (Math.max(w, h) > maxSide) context.resize(w >= h ? { width: maxSide } : { height: maxSide });
      const rendered = await context.renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      discard(saved.uri);
      const uri = `data:image/jpeg;base64,${saved.base64 || ''}`;
      if (isValidSelfie(uri)) return uri;
    }
    throw new Error('Could not prepare the selfie. Please try again.');
  } finally {
    discard(photo.uri);
  }
}

export default function SelfieCapture({ visible, onClose, onSubmit }) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const cameraRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [mountError, setMountError] = useState('');
  const [cameraKey, setCameraKey] = useState(0);

  useEffect(() => {
    if (!visible) {
      setPhoto(null);
      setReady(false);
      setError('');
      setMountError('');
      return undefined;
    }
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') getPermission(); });
    return () => sub.remove();
  }, [visible, getPermission]);

  const capture = async () => {
    if (!ready || capturing || !cameraRef.current) return;
    setCapturing(true);
    setError('');
    try {
      const shot = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (!shot?.uri) throw new Error('No photo was captured.');
      setPhoto(await compressSelfie(shot));
      setReady(false);
    } catch (err) {
      setError(err?.message || 'Could not take the photo. Please try again.');
    } finally {
      setCapturing(false);
    }
  };

  const submit = async () => {
    if (!photo || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(photo);
      setPhoto(null);
    } catch (err) {
      setError(err?.message || 'Could not upload your selfie. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const close = () => { if (!submitting) onClose(); };

  let body;
  if (!permission) {
    body = <View style={styles.light}><Loading label="Checking camera access" /></View>;
  } else if (!permission.granted) {
    const blocked = permission.canAskAgain === false;
    body = (
      <View style={styles.light}>
        <StateView
          icon="camera-outline"
          title={blocked ? 'Camera access is off' : 'Camera access needed'}
          message={blocked ? 'Enable camera access for Evegah in your device settings to take a selfie.' : 'We use your front camera to take a live selfie for identity verification.'}
          action={blocked ? 'Open settings' : 'Allow camera'}
          onAction={blocked ? () => Linking.openSettings() : requestPermission}
        />
      </View>
    );
  } else if (mountError) {
    body = (
      <View style={styles.light}>
        <StateView tone="error" icon="alert-circle-outline" title="Camera couldn't start" message={mountError} action="Try again" onAction={() => { setMountError(''); setReady(false); setCameraKey((k) => k + 1); }} />
      </View>
    );
  } else if (photo) {
    body = <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="none" />;
  } else {
    body = (
      <>
        <CameraView
          key={cameraKey}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="front"
          mode="picture"
          onCameraReady={() => setReady(true)}
          onMountError={(e) => setMountError(e?.message || 'The front camera is unavailable.')}
        />
        <View pointerEvents="none" style={styles.guideWrap}><View style={styles.guide} /></View>
      </>
    );
  }

  const live = permission?.granted && !mountError;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
        {visible ? body : null}
        <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
          <IconButton icon="close" label="Close camera" light={!live} onPress={close} />
          {live ? <Text style={styles.title}>{photo ? 'Check your selfie' : 'Take a selfie'}</Text> : null}
        </View>
        {live ? (
          <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.xl }]}>
            {error ? <Notice tone="error" text={error} /> : null}
            {photo ? (
              <View style={styles.actions}>
                <Button title="Retake" icon="refresh" variant="light" disabled={submitting} onPress={() => { setPhoto(null); setError(''); }} style={{ flex: 1 }} />
                <Button title="Submit" icon="checkmark" loading={submitting} onPress={submit} style={{ flex: 1 }} />
              </View>
            ) : (
              <>
                <Text style={styles.hint}>Fit your face inside the oval and use good lighting.</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Capture selfie" disabled={!ready || capturing} onPress={capture} style={[styles.shutter, !ready && { opacity: 0.5 }]}>
                  {capturing || !ready ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="camera" size={28} color={colors.primary} />}
                </Pressable>
              </>
            )}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  light: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.white },
  guideWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  guide: { width: 240, height: 320, borderRadius: 160, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md, backgroundColor: 'rgba(18,5,41,0.55)', alignItems: 'stretch' },
  hint: { fontFamily: fonts.medium, fontSize: 13, color: colors.white, textAlign: 'center' },
  shutter: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, backgroundColor: colors.white, borderWidth: 4, borderColor: colors.violetSoft, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: spacing.md },
});
