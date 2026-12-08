import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { timeAgo } from '../board';
import { colors, fonts, radius } from '../theme';
import type { Rankings } from '../types';
import { Sheet } from './Sheet';
import { sourceColor } from './SourceStrip';

export function SourcesSheet({ data, visible, onClose }: { data: Rankings | null; visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {data && (
        <View style={{ gap: 16 }}>
          <View>
            <Text style={styles.title}>THE SOURCES</Text>
            <Text style={styles.sub}>
              {data.sourcesOk} of {data.sourcesTotal} answered · {data.season} season · pulled {timeAgo(data.generatedAt)}
            </Text>
          </View>

          {data.sources.map((s, i) => (
            <View key={s.id} style={styles.card}>
              <View style={styles.head}>
                <View style={[styles.swatch, { backgroundColor: s.ok ? sourceColor(i) : colors.coral }]} />
                <Text style={styles.name}>{s.name}</Text>
                <Text style={[styles.status, { color: s.ok ? colors.volt : colors.coral }]}>{s.ok ? `${s.count} players` : 'unavailable'}</Text>
              </View>
              {s.ok ? (
                <>
                  <Text style={styles.note}>{[s.note, s.updated].filter(Boolean).join(' · ')}</Text>
                  <Text style={styles.note}>{s.scoringAware ? 'Follows the scoring type you picked.' : 'One list for every scoring type.'}</Text>
                  {s.weight !== undefined && s.weight < 1 && <Text style={styles.note}>Counts for half weight (same site as another source).</Text>}
                </>
              ) : (
                <Text style={[styles.note, { color: colors.coral }]}>{s.error}</Text>
              )}
            </View>
          ))}

          <View style={styles.how}>
            <Text style={styles.howTitle}>HOW THE SMASH WORKS</Text>
            <Text style={styles.howText}>
              Each source’s list becomes a rank. Sites that only publish draft averages are sorted into ranks first. A player’s consensus is the weighted average of the ranks he has,
              and he needs at least two sources to make the board. The Smash Score turns that average into 0–100. Tiers start where the average jumps.
            </Text>
          </View>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.chalk, letterSpacing: 1 },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.muted, marginTop: 2 },
  card: { backgroundColor: colors.raised, borderRadius: radius.md, padding: 14, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  name: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 17, color: colors.chalk },
  status: { fontFamily: fonts.bodySemi, fontSize: 13 },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  how: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, gap: 6 },
  howTitle: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 1.8, color: colors.volt },
  howText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
});
