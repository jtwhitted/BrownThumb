import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { identifyPlant } from '../api';
import { addScan, getPlant } from '../db';
import { notify } from '../dialogs';
import { toBase64Jpeg } from '../image';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import type { Analysis, Change, PlantRecord, ScanRecord } from '../types';
import { AnalysisView } from '../components/AnalysisView';
import { BeforeAfter } from '../components/BeforeAfter';
import { formatDate } from '../components/Trend';
import { Button, Label, Plate } from '../components/ui';

const MARK: Record<Change['kind'], { glyph: string; bg: string; fg: string }> = {
  improved: { glyph: '✓', bg: colors.forest, fg: colors.cream },
  worse: { glyph: '!', bg: colors.oxblood, fg: colors.cream },
  new_issue: { glyph: '!', bg: colors.brassLine, fg: '#2A200B' },
  unchanged: { glyph: '–', bg: colors.border, fg: colors.ink },
};

export function ResultScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Result'>) {
  const { photoUri, plantId } = route.params;
  // Held in state so the owner can swap in a corrected identification.
  const [analysis, setAnalysis] = useState<Analysis>(route.params.analysis);
  const [showOthers, setShowOthers] = useState(false);
  const [redoing, setRedoing] = useState<string | null>(null);
  const found = analysis.isPlant && analysis.plant && analysis.health;
  const [past, setPast] = useState<{ plant: PlantRecord; scans: ScanRecord[] } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (plantId) getPlant(plantId).then(setPast);
  }, [plantId]);

  const isRescan = plantId !== undefined;
  const previous = past?.scans[0];
  const comparison = analysis.comparison;

  async function saveToHistory() {
    if (!plantId || saving) return;
    setSaving(true);
    try {
      await addScan({ plantId, photoUri, analysis });
      navigation.reset({ index: 1, routes: [{ name: 'Home' }, { name: 'Plant', params: { id: plantId } }] });
    } finally {
      setSaving(false);
    }
  }

  async function chooseAlternative(alt: { commonName: string; scientificName: string }) {
    setRedoing(alt.commonName);
    try {
      const base64 = await toBase64Jpeg(photoUri, 1280);
      setAnalysis(await identifyPlant(base64, undefined, alt));
      setShowOthers(false);
    } catch (e) {
      notify('We could not redo that', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setRedoing(null);
    }
  }

  if (!found) {
    return (
      <SafeAreaView style={styles.root} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>We couldn't find a plant.</Text>
          <Text style={styles.body}>{analysis.message ?? 'Try again with the plant filling more of the frame, in good light.'}</Text>
          <Label color={colors.muted}>The photograph we looked at</Label>
          <Plate uri={photoUri} width="100%" height={240} />
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Try again" onPress={() => navigation.replace('Scan', { plantId })} />
        </View>
      </SafeAreaView>
    );
  }

  // Everything below is for a first scan of a new plant.
  if (!isRescan) {
    return (
      <SafeAreaView style={styles.root} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Label>Identification</Label>
          <AnalysisView analysis={analysis} photoUri={photoUri} />

          {(analysis.alternatives?.length ?? 0) > 0 ? (
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showOthers }}
                onPress={() => setShowOthers((v) => !v)}
                disabled={redoing !== null}
                style={styles.quietLink}
              >
                <Text style={styles.quietLinkText}>Not the right plant?</Text>
              </Pressable>
              {showOthers ? (
                <View style={{ alignSelf: 'stretch', borderTopWidth: 1, borderTopColor: colors.ruleSoft }}>
                  <Text style={[styles.muted, { paddingVertical: 8 }]}>Tap the right one and we'll redo the advice for it.</Text>
                  {analysis.alternatives!.map((alt) => (
                    <Pressable
                      key={alt.scientificName}
                      accessibilityRole="button"
                      accessibilityLabel={`It is a ${alt.commonName}`}
                      onPress={() => chooseAlternative(alt)}
                      disabled={redoing !== null}
                      style={styles.altRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.strong}>{alt.commonName}</Text>
                        <Text style={styles.altSci}>{alt.scientificName}</Text>
                      </View>
                      {redoing === alt.commonName ? <ActivityIndicator color={colors.forest} /> : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Name your plant" onPress={() => navigation.navigate('Name', { photoUri, analysis })} />
          <Button title="Scan again" variant="quiet" onPress={() => navigation.replace('Scan')} />
        </View>
      </SafeAreaView>
    );
  }

  const name = past?.plant.name ?? 'your plant';
  const earlier = past?.scans.length ?? 0;
  const advice = past ? past.scans.reduce((n, s) => n + (s.analysis.health?.plan.length ?? 0), 0) : 0;
  const prevPlan = previous?.analysis.health?.plan ?? [];

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Label>
          {name} · {formatDate(Date.now())} check-in
        </Label>
        <Text style={styles.title}>{comparison?.headline ?? `Here's how ${name} is doing.`}</Text>

        {comparison && !comparison.samePlant ? (
          <View style={styles.warn}>
            <Label color={colors.oxblood}>This may be a different plant</Label>
            <Text style={styles.body}>
              The photograph doesn't look like {name}. You can still save it here, or go back and scan again.
            </Text>
          </View>
        ) : null}

        {earlier > 0 ? (
          <View style={styles.memo}>
            <Label>From memory</Label>
            <Text style={[styles.body, { color: '#3A2F14' }]}>
              This assessment drew on <Text style={{ fontFamily: fonts.bodyStrong }}>{earlier} earlier {earlier === 1 ? 'scan' : 'scans'}</Text>
              {advice > 0 ? <> and <Text style={{ fontFamily: fonts.bodyStrong }}>{advice} recommendations</Text></> : null}, so the advice reflects what you've already done.
            </Text>
          </View>
        ) : null}

        <BeforeAfter
          before={previous?.photoUri}
          after={photoUri}
          beforeLabel={previous ? `${formatDate(previous.createdAt)} · Before` : 'Before'}
          afterLabel="Today"
        />

        {comparison && comparison.changes.length > 0 ? (
          <View>
            <Text style={styles.h2}>What has changed</Text>
            {comparison.changes.map((c, i) => {
              const m = MARK[c.kind];
              return (
                <View key={i} style={styles.change}>
                  <View style={[styles.mark, { backgroundColor: m.bg }]}>
                    <Text style={{ color: m.fg, fontFamily: fonts.bodyStrong, fontSize: 12 }}>{m.glyph}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.strong}>{c.title}</Text>
                    <Text style={styles.muted}>{c.detail}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {prevPlan.length > 0 && previous ? (
          <View style={{ gap: 6 }}>
            <Text style={styles.h2}>Your previous advice</Text>
            {prevPlan.map((p, i) => {
              const done = previous.completedSteps.includes(i);
              return (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
                  <Text style={[styles.body, { flex: 1 }]}>{p.title}</Text>
                  <Label color={done ? colors.forest : colors.muted}>{done ? 'Done' : 'Not marked'}</Label>
                </View>
              );
            })}
          </View>
        ) : null}

        <AnalysisView analysis={analysis} compact />
      </ScrollView>
      <View style={styles.footer}>
        <Button title={`Save to ${name}'s history`} onPress={saveToHistory} disabled={saving} />
        <Button title="Discard" variant="quiet" onPress={() => navigation.popToTop()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 24, gap: 20 },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 38, color: colors.ink },
  h2: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 8 },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.ink },
  muted: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.muted },
  strong: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors.ink },
  change: { flexDirection: 'row', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.ruleSoft },
  mark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  quietLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  quietLinkText: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.muted, textDecorationLine: 'underline' },
  altRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.ruleSoft },
  altSci: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.muted },
  memo: { borderWidth: 1, borderColor: colors.brassLine, backgroundColor: colors.goldTint, padding: 14, gap: 4 },
  warn: { borderWidth: 1, borderColor: colors.oxblood, backgroundColor: colors.oxbloodTint, padding: 14, gap: 4 },
  footer: { paddingHorizontal: 28, paddingTop: 12, paddingBottom: 12, gap: 4, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.ground },
});
