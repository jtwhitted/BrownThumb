import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Availability } from '../board';
import { colors, fonts, radius, spreadStyle } from '../theme';
import type { Player } from '../types';

interface Props {
  player: Player;
  tab: string; // 'ALL' or a position
  posColor: string;
  availability: Availability;
  movement: number;
  onPress: (p: Player) => void;
}

function PlayerRowBase({ player: p, tab, posColor, availability, movement, onPress }: Props) {
  const inPosition = tab !== 'ALL';
  const big = inPosition ? p.posRank : p.rank;
  const taken = availability === 'taken';
  const mine = availability === 'mine';
  const spread = spreadStyle[p.spread];

  return (
    <Pressable
      onPress={() => onPress(p)}
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${p.pos} ${p.posRank} at ${p.team}, overall ${p.rank}. ${spread.label}.`}
      style={({ pressed }) => [styles.row, mine && styles.mine, pressed && { backgroundColor: colors.raised }]}
    >
      <View style={styles.rankCol}>
        <Text style={[styles.rank, taken && styles.dim]}>{big}</Text>
        {movement !== 0 && (
          <Text style={[styles.move, { color: movement > 0 ? colors.volt : colors.coral }]}>
            {movement > 0 ? '▲' : '▼'}
            {Math.abs(movement)}
          </Text>
        )}
      </View>

      <View style={styles.mid}>
        <Text numberOfLines={1} style={[styles.name, taken && styles.strike]}>
          {p.name}
        </Text>
        <View style={styles.sub}>
          <View style={[styles.pill, { borderColor: posColor }]}>
            <Text style={[styles.pillText, { color: posColor }]}>{inPosition ? `#${p.rank} OVR` : `${p.pos}${p.posRank}`}</Text>
          </View>
          <Text style={styles.team}>{p.team}</Text>
          {inPosition && p.positions.length > 1 && <Text style={styles.also}>{p.positions.filter((x) => x !== p.pos).join('/')}</Text>}
          {mine && <Text style={styles.tag}>MINE</Text>}
          {taken && <Text style={styles.tagTaken}>TAKEN</Text>}
        </View>
      </View>

      <View style={styles.right}>
        <Text style={[styles.score, taken && styles.dim]}>{p.score}</Text>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${p.score}%`, backgroundColor: spread.color }]} />
        </View>
      </View>
    </Pressable>
  );
}

export const PlayerRow = memo(PlayerRowBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, gap: 12, minHeight: 64 },
  mine: { backgroundColor: 'rgba(199,245,74,0.09)', borderLeftWidth: 3, borderLeftColor: colors.volt },
  rankCol: { width: 46, alignItems: 'center' },
  rank: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.chalk },
  move: { fontFamily: fonts.bodySemi, fontSize: 11, marginTop: -2 },
  mid: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.chalk },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1 },
  pillText: { fontFamily: fonts.displaySemi, fontSize: 13, letterSpacing: 0.5 },
  team: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  also: { fontFamily: fonts.body, fontSize: 12, color: colors.faint },
  tag: { fontFamily: fonts.displaySemi, fontSize: 12, color: colors.volt, letterSpacing: 1 },
  tagTaken: { fontFamily: fonts.displaySemi, fontSize: 12, color: colors.faint, letterSpacing: 1 },
  right: { width: 46, alignItems: 'flex-end', gap: 4 },
  score: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.chalk },
  bar: { width: 38, height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2 },
  dim: { color: colors.faint },
  strike: { color: colors.faint, textDecorationLine: 'line-through' },
});
