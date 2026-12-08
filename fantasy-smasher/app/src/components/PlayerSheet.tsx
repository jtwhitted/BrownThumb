import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { availability, headline, insights, type Availability } from '../board';
import { colors, fonts, radius, spreadStyle } from '../theme';
import type { DraftState, Player, SourceReport } from '../types';
import { Sheet } from './Sheet';
import { SourceStrip, sourceColor } from './SourceStrip';

interface Props {
  player: Player | null;
  sources: SourceReport[];
  draft: DraftState;
  posColor: string;
  onMark: (id: string, to: Availability) => void;
  onClose: () => void;
}

export function PlayerSheet({ player: p, sources, draft, posColor, onMark, onClose }: Props) {
  const order = sources.map((s) => s.id);
  const ins = p ? insights(p, sources) : null;
  const state = p ? availability(draft, p.id) : 'open';
  const spread = p ? spreadStyle[p.spread] : null;

  return (
    <Sheet visible={!!p} onClose={onClose}>
      {p && ins && spread && (
        <View style={{ gap: 18 }}>
          <View>
            <Text style={styles.name}>{p.name}</Text>
            <Text style={styles.meta}>
              <Text style={{ color: posColor }}>{p.positions.join(' / ')}</Text>  ·  {p.team}
            </Text>
          </View>

          <View style={styles.stats}>
            <Stat label="OVERALL" value={`#${p.rank}`} />
            <Stat label={p.pos} value={`#${p.posRank}`} accent={posColor} />
            <Stat label="SMASH SCORE" value={String(p.score)} accent={colors.volt} />
          </View>

          <View style={[styles.verdict, { borderColor: spread.color }]}>
            <View style={[styles.dot, { backgroundColor: spread.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.verdictTitle, { color: spread.color }]}>{spread.label}</Text>
              <Text style={styles.verdictText}>{headline(p, ins)}</Text>
            </View>
          </View>

          <View>
            <Text style={styles.section}>WHERE EACH SOURCE HAS HIM</Text>
            <SourceStrip views={ins.views} mean={p.mean} order={order} />
          </View>

          <View style={styles.table}>
            {ins.views.map((v) => (
              <View key={v.id} style={styles.line}>
                <View style={[styles.swatch, { backgroundColor: sourceColor(order.indexOf(v.id)) }]} />
                <Text style={styles.src}>{v.name}</Text>
                <Text style={styles.delta}>
                  {Math.abs(v.delta) < 0.5 ? 'with the crowd' : v.delta > 0 ? `${v.delta.toFixed(1)} higher than avg` : `${Math.abs(v.delta).toFixed(1)} lower than avg`}
                </Text>
                <Text style={styles.srcRank}>#{v.rank}</Text>
              </View>
            ))}
            {sources.filter((s) => s.ok && p.ranks[s.id] === undefined).map((s) => (
              <View key={s.id} style={styles.line}>
                <View style={[styles.swatch, { backgroundColor: colors.line }]} />
                <Text style={[styles.src, { color: colors.faint }]}>{s.name}</Text>
                <Text style={styles.delta}>doesn’t list him</Text>
                <Text style={[styles.srcRank, { color: colors.faint }]}>—</Text>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            {state === 'open' ? (
              <>
                <Action label="Taken by someone" onPress={() => onMark(p.id, 'taken')} />
                <Action label="Mine!" primary onPress={() => onMark(p.id, 'mine')} />
              </>
            ) : (
              <>
                <Action label={state === 'mine' ? 'Mine ✓  (tap to undo)' : 'Taken  (tap to undo)'} onPress={() => onMark(p.id, 'open')} />
                {state === 'taken' && <Action label="Actually, mine!" primary onPress={() => onMark(p.id, 'mine')} />}
              </>
            )}
          </View>
        </View>
      )}
    </Sheet>
  );
}

function Stat({ label, value, accent = colors.chalk }: { label: string; value: string; accent?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: accent }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Action({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, primary && styles.actionPrimary, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.actionText, primary && { color: colors.voltInk }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.display, fontSize: 36, color: colors.chalk, lineHeight: 40 },
  meta: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.muted, marginTop: 2 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.raised, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32 },
  statLabel: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 1.5, color: colors.muted, marginTop: 2 },
  verdict: { flexDirection: 'row', gap: 12, borderWidth: 1.5, borderRadius: radius.md, padding: 12, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  verdictTitle: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.5 },
  verdictText: { fontFamily: fonts.body, fontSize: 14, color: colors.chalk, marginTop: 1 },
  section: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 1.8, color: colors.muted, marginBottom: 6 },
  table: { gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  src: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.chalk, width: 120 },
  delta: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  srcRank: { fontFamily: fonts.display, fontSize: 22, color: colors.chalk, minWidth: 44, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  action: { flex: 1, minHeight: 50, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  actionPrimary: { backgroundColor: colors.volt, borderColor: colors.volt },
  actionText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.chalk },
});
