import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { deletePlant, getPlant } from '../db';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import type { PlantRecord, ScanRecord } from '../types';
import { AnalysisView } from '../components/AnalysisView';
import { Button, Label } from '../components/ui';

export function PlantScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Plant'>) {
  const [data, setData] = useState<{ plant: PlantRecord; scans: ScanRecord[] } | null | undefined>(undefined);

  useEffect(() => {
    getPlant(route.params.id).then(setData);
  }, [route.params.id]);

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

  function confirmDelete() {
    Alert.alert(`Remove ${plant.name}?`, 'This deletes its photographs and notes from this device.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await deletePlant(plant.id);
          navigation.popToTop();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ gap: 4 }}>
          <Label>{plant.location}</Label>
        </View>
        <AnalysisView analysis={latest.analysis} photoUri={latest.photoUri} title={plant.name} />
        <Button title="Remove from garden" variant="quiet" onPress={confirmDelete} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 40, gap: 18 },
  title: { fontFamily: fonts.display, fontSize: 34, color: colors.ink },
});
