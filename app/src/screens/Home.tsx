import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { listPlants, type PlantSummary } from '../db';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import { InstallLink } from '../components/InstallLink';
import { Button, Label, Plate, Tag } from '../components/ui';

const STATUS = {
  healthy: { text: 'Thriving', tone: 'good' },
  needs_attention: { text: 'Needs care', tone: 'warn' },
  unhealthy: { text: 'Needs help', tone: 'warn' },
} as const;

export function HomeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Home'>) {
  const [plants, setPlants] = useState<PlantSummary[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      listPlants().then((p) => live && setPlants(p));
      return () => {
        live = false;
      };
    }, []),
  );

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Label>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Label>
        <Text style={styles.title}>My Garden</Text>
        <InstallLink />
      </View>

      {plants === null ? (
        <ActivityIndicator color={colors.forest} style={{ marginTop: 40 }} />
      ) : plants.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Your garden is empty.</Text>
          <Text style={styles.emptyBody}>
            Photograph a plant and we'll tell you what it is, how it's doing, and exactly what to do next.
          </Text>
          <Button title="Scan your first plant" onPress={() => navigation.navigate('Scan')} />
        </View>
      ) : (
        <FlatList
          data={plants}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ paddingHorizontal: 28, paddingBottom: 140 }}
          ListHeaderComponent={
            <View style={styles.listHead}>
              <Text style={styles.h2}>Your plants</Text>
              <Label>{plants.length === 1 ? '1 in the collection' : `${plants.length} in the collection`}</Label>
            </View>
          }
          renderItem={({ item }) => {
            const status = item.latestScan?.analysis.health?.status;
            const s = status ? STATUS[status] : null;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${item.commonName}`}
                onPress={() => navigation.navigate('Plant', { id: item.id })}
                style={styles.row}
              >
                <Plate uri={item.latestScan?.photoUri} width={64} height={80} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.plantName}>{item.name}</Text>
                  <Text style={styles.sci}>{item.scientificName}</Text>
                  <Text style={styles.meta}>
                    {item.location} · {item.scanCount} {item.scanCount === 1 ? 'scan' : 'scans'}
                  </Text>
                </View>
                {s ? <Tag title={s.text} tone={s.tone} /> : null}
              </Pressable>
            );
          }}
        />
      )}

      {plants && plants.length > 0 ? (
        <View style={styles.fabWrap} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan a plant"
            onPress={() => navigation.navigate('Scan')}
            style={styles.fab}
          >
            <Text style={styles.fabText}>Scan</Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  header: { paddingHorizontal: 28, paddingTop: 24, paddingBottom: 16, gap: 2 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 8 },
  h2: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.ruleSoft },
  plantName: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  sci: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.muted },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  empty: { paddingHorizontal: 28, paddingTop: 48, gap: 16 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 34, color: colors.ink },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.muted },
  fabWrap: { position: 'absolute', left: 0, right: 0, bottom: 28, alignItems: 'center' },
  fab: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.ground },
  fabText: { fontFamily: fonts.bodyStrong, fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.cream },
});
