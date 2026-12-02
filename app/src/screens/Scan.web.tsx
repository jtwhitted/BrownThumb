// Browser version of the Scan screen. Instead of a live camera view (which needs a permission
// prompt and gives soft, low-resolution frames), it opens the phone's own camera app, which needs
// no permission and takes a proper photograph.
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import { Button, Label, Leaf } from '../components/ui';
import { useAnalyze } from '../useAnalyze';

export function ScanScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Scan'>) {
  const plantId = route.params?.plantId;
  const { busy, analyze } = useAnalyze(navigation, plantId);

  // The picker must be opened straight from the tap, so these don't await anything first.
  function takePhoto() {
    if (busy) return;
    ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: ImagePicker.CameraType.back, quality: 0.9 }).then((res) => {
      if (!res.canceled && res.assets[0]) analyze(res.assets[0].uri);
    });
  }

  function choosePhoto() {
    if (busy) return;
    ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 }).then((res) => {
      if (!res.canceled && res.assets[0]) analyze(res.assets[0].uri);
    });
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>←</Text>
        </Pressable>
        <Text style={styles.heading}>{plantId ? 'Check-in' : 'Scan a plant'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.plate}>
          <View style={styles.plateInner}>
            <Leaf size={150} />
            <Text style={styles.caption}>{plantId ? 'Same angle, same light as last time' : 'Plate I. Your plant, here'}</Text>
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

        <View style={{ gap: 8 }}>
          <Button title="Take a photo" onPress={takePhoto} disabled={busy} />
          <Button title="Choose from library" variant="outline" onPress={choosePhoto} disabled={busy} />
          <Text style={styles.note}>This opens your phone's camera. Nothing to allow.</Text>
        </View>
      </ScrollView>

      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.cream} size="large" />
          <Text style={styles.busyText}>{plantId ? 'Comparing with earlier scans…' : 'Examining your plant…'}</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  backText: { fontFamily: fonts.body, fontSize: 18, color: colors.ink },
  heading: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  scroll: { paddingHorizontal: 28, paddingTop: 20, paddingBottom: 32, gap: 20 },
  plate: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.sage, padding: 8, height: 280 },
  plateInner: { flex: 1, borderWidth: 1, borderColor: colors.brassLine, alignItems: 'center', justifyContent: 'center', gap: 6 },
  caption: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted },
  tip: { borderWidth: 1, borderColor: colors.brassLine, backgroundColor: colors.goldTint, padding: 14, gap: 4 },
  tipText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: '#3A2F14' },
  note: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 4 },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,28,23,0.82)', alignItems: 'center', justifyContent: 'center', gap: 14 },
  busyText: { fontFamily: fonts.displayItalic, fontSize: 22, color: colors.cream },
});
