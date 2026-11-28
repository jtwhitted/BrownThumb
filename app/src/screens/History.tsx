import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getPlant, setStepDone } from '../db';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import type { PlantRecord, ScanRecord } from '../types';
import { BeforeAfter } from '../components/BeforeAfter';
import { Trend, formatDate } from '../components/Trend';
import { Button, Label, Plate, Tag } from '../components/ui';

const STATUS = {
  healthy: { text: 'Healthy', tone: 'good' },
  needs_attention: { text: 'Needs care', tone: 'warn' },
  unhealthy: { text: 'Needs help', tone: 'warn' },
} as const;

const DOT = { healthy: colors.forest, needs_attention: colors.brassLine, unhealthy: colors.oxblood } as const;

export function HistoryScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'History'>) {
  const [data, setData] = useState<{ plant: PlantRecord; scans: ScanRecord[] } | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      getPlant(route.params.id).then(setData);
    }, [route.params.id]),
  );

  if (data === undefined) return <ActivityIndicator color={colors.forest} style={{ marginTop: 80 }} />;
  if (data === null) return <Text style={[styles.title, { padding: 28 }]}>We couldn't find that plant.</Text>;

  const { plant, scans } = data; // newest first
  const first = scans[scans.length - 1];
  const latest = scans[0];
  const days = first && latest ? Math.max(1, Math.round((latest.createdAt - first.createdAt) / 86_400_000)) : 0;

  async function toggle(scan: ScanRecord, index: number) {
    const done = !scan.completedSteps.includes(index);
    setData((d) =>
      d
        ? {
            ...d,
            scans: d.scans.map((s) =>
              s.id === scan.id
                ? { ...s, completedSteps: done ? [...s.completedSteps, index] : s.completedSteps.filter((i) => i !== index) }
                : s,
            ),
          }
        : d,
    );
    await setStepDone(scan.id, index, done);
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ gap: 6 }}>
          <Label>{plant.name} · History</Label>
          <Text style={styles.title}>
            {scans.length === 1 ? 'The first chapter.' : `${scans.length} scans over ${days} ${days === 1 ? 'day' : 'days'}.`}
          </Text>
          <Text style={styles.body}>
            Every scan is saved with its photograph and advice, so each new assessment takes into account what you've already tried.
          </Text>
        </View>

        {first && latest && scans.length > 1 ? (
          <BeforeAfter
            before={first.photoUri}
            after={latest.photoUri}
            beforeLabel={`${formatDate(first.createdAt)} · First`}
            afterLabel={`${formatDate(latest.createdAt)} · Latest`}
          />
        ) : null}

        <Trend scans={scans} />

        <View>
          {scans.map((scan, i) => {
            const h = scan.analysis.health;
            const status = h ? STATUS[h.status] : null;
            const isLast = i === scans.length - 1;
            return (
              <View key={scan.id} style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ alignItems: 'center', width: 12, paddingTop: 4 }}>
                  <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: h ? DOT[h.status] : colors.border }} />
                  {!isLast ? <View style={{ flex: 1, width: 1, backgroundColor: colors.border, marginTop: 4 }} /> : null}
                </View>
                <View style={{ flex: 1, gap: 10, paddingBottom: isLast ? 0 : 24 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Label>
                      {formatDate(scan.createdAt)}
                      {i === 0 ? ' · Latest' : isLast ? ' · First scan' : ''}
                    </Label>
                    {status ? <Tag title={status.text} tone={status.tone} /> : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Plate uri={scan.photoUri} width={72} height={92} />
                    <Text style={[styles.italic, { flex: 1 }]}>
                      {scan.analysis.comparison?.headline ?? h?.headline ?? ''}
                    </Text>
                  </View>
                  {h && h.plan.length > 0 ? (
                    <View style={{ borderTopWidth: 1, borderTopColor: colors.ruleSoft, paddingTop: 8, gap: 2 }}>
                      <Label>Advice given</Label>
                      {h.plan.map((p, idx) => {
                        const done = scan.completedSteps.includes(idx);
                        return (
                          <Pressable
                            key={idx}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: done }}
                            onPress={() => toggle(scan, idx)}
                            style={{ flexDirection: 'row', gap: 10, minHeight: 44, alignItems: 'center' }}
                          >
                            <View style={[styles.box, done && { backgroundColor: colors.forest }]}>
                              {done ? <Text style={{ color: colors.cream, fontSize: 12, lineHeight: 15 }}>✓</Text> : null}
                            </View>
                            <Text style={[styles.small, { flex: 1 }, done && { color: colors.muted, textDecorationLine: 'line-through' }]}>
                              {p.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        <Button title={`Scan ${plant.name} again`} onPress={() => navigation.navigate('Scan', { plantId: plant.id })} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 40, gap: 22 },
  title: { fontFamily: fonts.display, fontSize: 38, lineHeight: 40, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.muted },
  italic: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.ink },
  box: { width: 20, height: 20, borderWidth: 1.5, borderColor: colors.forest, borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
});
