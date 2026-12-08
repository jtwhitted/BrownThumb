import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FieldLines } from '../components/FieldLines';
import { Wordmark } from '../components/Logo';
import { SportIcon } from '../components/SportIcon';
import { SPORTS, sportById } from '../config';
import { tap } from '../haptics';
import type { Selection } from '../storage';
import { colors, fonts, radius } from '../theme';
import type { SportId } from '../types';

export function HomeScreen({ initial, onGo }: { initial: Selection | null; onGo: (s: Selection) => void }) {
  const insets = useSafeAreaInsets();
  const [sport, setSport] = useState<SportId>(initial?.sport ?? 'nfl');
  const option = sportById(sport);
  const [scoring, setScoring] = useState<string>(initial && initial.sport === sport ? initial.scoring : option.scorings[option.scorings.length - 1].id);

  const pickSport = (id: SportId) => {
    tap();
    setSport(id);
    const o = sportById(id);
    setScoring(initial && initial.sport === id ? initial.scoring : o.scorings[o.scorings.length - 1].id);
  };

  return (
    <View style={styles.root}>
      <FieldLines />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <Wordmark />
        <Text style={styles.pitch}>Every top ranking.{'\n'}One smarter list.</Text>
        <Text style={styles.lede}>We pull this season’s rankings from the big fantasy sites, blend them, and hand you one board for draft day.</Text>

        <Text style={styles.step}>1 · PICK YOUR GAME</Text>
        <View style={styles.grid}>
          {SPORTS.map((s) => {
            const on = s.id === sport;
            return (
              <Pressable
                key={s.id}
                onPress={() => pickSport(s.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.card, on && styles.cardOn, pressed && { opacity: 0.85 }]}
              >
                <SportIcon sport={s.id} color={on ? colors.volt : colors.chalk} />
                <Text style={[styles.cardName, on && { color: colors.volt }]}>{s.name}</Text>
                <Text style={styles.cardSub}>
                  {s.league} · {s.tagline}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.step}>2 · HOW DO YOU SCORE?</Text>
        <View style={{ gap: 10 }}>
          {option.scorings.map((s) => {
            const on = s.id === scoring;
            return (
              <Pressable
                key={s.id}
                onPress={() => {
                  tap();
                  setScoring(s.id);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { opacity: 0.85 }]}
              >
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionName}>{s.label}</Text>
                  <Text style={styles.optionBlurb}>{s.blurb}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => onGo({ sport, scoring })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.98 }] }]}
        >
          <Text style={styles.ctaText}>BUILD MY BOARD</Text>
        </Pressable>
        <Text style={styles.fine}>Rankings come from public pages and APIs of the sites we list in the app. Draft marks stay on your device.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 20, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  pitch: { fontFamily: fonts.display, fontSize: 46, lineHeight: 48, color: colors.chalk, marginTop: 22 },
  lede: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.muted, marginBottom: 6 },
  step: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 2, color: colors.volt, marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, padding: 16, gap: 8 },
  cardOn: { borderColor: colors.volt, backgroundColor: colors.raised },
  cardName: { fontFamily: fonts.display, fontSize: 24, color: colors.chalk, letterSpacing: 0.5 },
  cardSub: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, padding: 14 },
  optionOn: { borderColor: colors.volt },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.volt },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.volt },
  optionName: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.chalk },
  optionBlurb: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  cta: { marginTop: 18, backgroundColor: colors.volt, minHeight: 58, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.display, fontSize: 22, letterSpacing: 2, color: colors.voltInk },
  fine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.faint, textAlign: 'center', marginTop: 4 },
});
