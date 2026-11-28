import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { IdentifyError, identifyPlant } from '../api';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import { Button, Label } from '../components/ui';
import { notify } from '../dialogs';
import { buildHistory } from '../history';
import { toBase64Jpeg } from '../image';

export function ScanScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Scan'>) {
  const plantId = route.params?.plantId;
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);

  async function analyze(uri: string) {
    setBusy(true);
    try {
      const base64 = await toBase64Jpeg(uri, 1280);
      const history = plantId ? await buildHistory(plantId) : undefined;
      const analysis = await identifyPlant(base64, history);
      navigation.replace('Result', { photoUri: uri, analysis, plantId });
    } catch (e) {
      notify('We could not read that photo', e instanceof IdentifyError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function snap() {
    if (busy || !camera.current) return;
    const photo = await camera.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
    if (photo?.uri) await analyze(photo.uri);
  }

  async function pick() {
    if (busy) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled && res.assets[0]) await analyze(res.assets[0].uri);
  }

  if (!permission) return <View style={styles.dark} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.dark, { padding: 28, justifyContent: 'center', gap: 16 }]}>
        <Text style={styles.permTitle}>We need your camera.</Text>
        <Text style={styles.permBody}>
          Brown Thumb photographs your plant to identify it and judge its health. Photos are saved on this device. To analyze a plant, the new photo (and, for a re-scan, a couple of earlier ones) is sent to Google's Gemini.
        </Text>
        <Button title="Allow camera" onPress={requestPermission} />
        <Button title="Choose from library instead" variant="outline" onPress={pick} />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.dark}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />
      <SafeAreaView style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close camera" onPress={() => navigation.goBack()} style={styles.round}>
            <Text style={styles.roundText}>✕</Text>
          </Pressable>
          <Text style={styles.heading}>{plantId ? 'Check-in' : 'Scan'}</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.frameWrap} pointerEvents="none">
          <View style={styles.frame}>
            <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 1.5, borderLeftWidth: 1.5 }]} />
            <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 1.5, borderRightWidth: 1.5 }]} />
            <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 1.5, borderLeftWidth: 1.5 }]} />
            <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 1.5, borderRightWidth: 1.5 }]} />
          </View>
        </View>

        <View style={styles.tip}>
          <Label>For a better reading</Label>
          <Text style={styles.tipText}>
            {plantId
              ? 'Photograph it from the same angle and in similar light as last time, so we can see what has changed.'
              : 'Stand close, use daylight, and include any yellow or spotted leaves. If you can see the soil, include that too.'}
          </Text>
        </View>

        <View style={styles.shutterRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose from photo library" onPress={pick} style={styles.sq}>
            <Text style={styles.roundText}>▦</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Take photo" onPress={snap} style={styles.shutterRing}>
            <View style={styles.shutter} />
          </Pressable>
          <View style={{ width: 52 }} />
        </View>
      </SafeAreaView>

      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.cream} size="large" />
          <Text style={styles.busyText}>{plantId ? 'Comparing with earlier scans…' : 'Examining your plant…'}</Text>
        </View>
      ) : null}
    </View>
  );
}

const GOLD = '#D8BE82';
const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#141C17' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  heading: { fontFamily: fonts.display, fontSize: 24, color: colors.cream },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(251,248,241,0.5)', backgroundColor: 'rgba(20,28,23,0.6)', alignItems: 'center', justifyContent: 'center' },
  roundText: { color: colors.cream, fontSize: 18 },
  frameWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 300, height: 400 },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: GOLD },
  tip: { marginHorizontal: 24, backgroundColor: colors.cream, padding: 14, gap: 4, borderRadius: 2 },
  tipText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.ink },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 36, paddingVertical: 20 },
  sq: { width: 52, height: 52, borderRadius: 2, borderWidth: 1, borderColor: 'rgba(251,248,241,0.6)', alignItems: 'center', justifyContent: 'center' },
  shutterRing: { width: 82, height: 82, borderRadius: 41, borderWidth: 1.5, borderColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.cream },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,28,23,0.82)', alignItems: 'center', justifyContent: 'center', gap: 14 },
  busyText: { fontFamily: fonts.displayItalic, fontSize: 22, color: colors.cream },
  permTitle: { fontFamily: fonts.display, fontSize: 36, color: colors.cream },
  permBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: 'rgba(251,248,241,0.8)' },
});
