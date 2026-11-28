import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { deletePlant, getPlant, setStepDone } from '../db';
import { confirmAction } from '../dialogs';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import type { PlantRecord, ScanRecord } from '../types';
import { AnalysisView } from '../components/AnalysisView';
import { Button, Label } from '../components/ui';

export function PlantScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Plant'>) {
  const [data, setData] = useState<{ plant: PlantRecord; scans: ScanRecord[] } | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      getPlant(route.params.id).then(setData);
    }, [route.params.id]),
  );

  if (data === undefined) return <ActivityIndicator color={colors.forest} style={{ marginTop: 80 }} />;
  if (data === null || !data.scans[0]) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={[styles.title, { padding: 28 }]}>We couldn't find that plant.</Text>
      </SafeAreaView>
    );
  }

  const { plant, scans } = data;
  const latest = scans[0];

  async function toggle(index: number) {
    const done = !latest.completedSteps.includes(index);
    // Update the screen first so the tick feels instant, then persist it.
    setData((d) =>
      d
        ? {
            ...d,
            scans: d.scans.map((s) =>
              s.id === latest.id
                ? { ...s, completedSteps: done ? [...s.completedSteps, index] : s.completedSteps.filter((i) => i !== index) }
                : s,
            ),
          }
        : d,
    );
    await setStepDone(latest.id, index, done);
  }

  async function confirmDelete() {
    const ok = await confirmAction({
      title: `Remove ${plant.name}?`,
      message: 'This deletes its photographs and history from this device.',
      confirmLabel: 'Remove',
      cancelLabel: 'Keep it',
      destructive: true,
    });
    if (!ok) return;
    await deletePlant(plant.id);
    navigation.popToTop();
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Label>{plant.location}</Label>
        <AnalysisView
          analysis={latest.analysis}
          photoUri={latest.photoUri}
          title={plant.name}
          completed={latest.completedSteps}
          onToggleStep={toggle}
        />
        <View style={{ gap: 8, marginTop: 4 }}>
          <Button title={`Scan ${plant.name} again`} onPress={() => navigation.navigate('Scan', { plantId: plant.id })} />
          <Button
            title={scans.length > 1 ? `View history · ${scans.length} scans` : 'View history'}
            variant="outline"
            onPress={() => navigation.navigate('History', { id: plant.id })}
          />
          <Button title="Remove from garden" variant="quiet" onPress={confirmDelete} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 40, gap: 18 },
  title: { fontFamily: fonts.display, fontSize: 34, color: colors.ink },
});
