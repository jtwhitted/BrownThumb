import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { STATUS_LEVEL } from '../history';
import type { ScanRecord } from '../types';
import { Label } from './ui';

/** Health over time, oldest scan on the left. Fewer than two scans shows nothing. */
export function Trend({ scans }: { scans: ScanRecord[] }) {
  const ordered = [...scans].reverse();
  if (ordered.length < 2) return null;

  const W = 300;
  const H = 96;
  const padX = 28;
  const yFor = (level: number) => 74 - ((level - 1) / 2) * 56;
  const xFor = (i: number) => padX + (i * (W - padX * 2)) / (ordered.length - 1);
  const levels = ordered.map((s) => STATUS_LEVEL[s.analysis.health?.status ?? 'needs_attention']);
  const first = levels[0] ?? 1;
  const last = levels[levels.length - 1] ?? 1;
  const verdict = last > first ? 'Improving' : last < first ? 'Declining' : 'Steady';

  return (
    <View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper, padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Label>Health trend</Label>
        <Text style={{ fontFamily: fonts.bodyStrong, fontSize: 12, color: last >= first ? colors.forest : colors.oxblood }}>{verdict}</Text>
      </View>
      <Svg
        width="100%"
        height={H + 16}
        viewBox={`0 0 ${W} ${H + 16}`}
        accessibilityLabel={`Health trend across ${ordered.length} scans: ${verdict}`}
      >
        {[1, 2, 3].map((l) => (
          <Line key={l} x1={12} x2={W - 12} y1={yFor(l)} y2={yFor(l)} stroke={colors.ruleSoft} />
        ))}
        <Polyline points={levels.map((l, i) => `${xFor(i)},${yFor(l)}`).join(' ')} fill="none" stroke={colors.forest} strokeWidth={1.6} />
        {levels.map((l, i) => (
          <Circle
            key={i}
            cx={xFor(i)}
            cy={yFor(l)}
            r={i === levels.length - 1 ? 5 : 4.5}
            fill={i === levels.length - 1 ? colors.forest : colors.ground}
            stroke={colors.forest}
            strokeWidth={1.6}
          />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.muted }}>{formatDate(ordered[0]!.createdAt)}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.muted }}>{formatDate(ordered[ordered.length - 1]!.createdAt)}</Text>
      </View>
    </View>
  );
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
