import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { SourceView } from '../board';
import { colors, fonts, positionPalette } from '../theme';

export const sourceColor = (index: number) => positionPalette[index % positionPalette.length];

/**
 * Every source's rank for one player as dots on a line, with the consensus marked as a diamond.
 * When the dots huddle together the sources agree; a long line is a debate.
 */
export function SourceStrip({ views, mean, order }: { views: SourceView[]; mean: number; order: string[] }) {
  const [w, setW] = useState(0);
  const ranks = views.map((v) => v.rank);
  const lo = Math.max(1, Math.min(...ranks, mean) - 2);
  const hi = Math.max(...ranks, mean) + 2;
  const pad = 16;
  const x = (r: number) => pad + ((r - lo) / (hi - lo || 1)) * Math.max(1, w - pad * 2);
  // Dots with similar ranks would sit on top of each other, so each takes the first free "lane"
  // above or below the line.
  const lanes = [-17, 17, -35, 35, -53, 53];
  const placed: { x: number; lane: number }[] = [];
  const dots = [...views]
    .sort((a, b) => a.rank - b.rank)
    .map((v) => {
      const px = x(v.rank);
      let lane = 0;
      while (lane < lanes.length - 1 && placed.some((d) => d.lane === lane && Math.abs(d.x - px) < 17)) lane++;
      placed.push({ x: px, lane });
      return { v, px, dy: lanes[lane] };
    });
  const reach = Math.max(...dots.map((d) => Math.abs(d.dy)), 22) + 12;
  const mid = reach;
  const H = reach * 2 + 18;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={styles.wrap}>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Line x1={pad} y1={mid} x2={w - pad} y2={mid} stroke={colors.line} strokeWidth={3} strokeLinecap="round" />
          <Line x1={x(mean)} y1={mid - 22} x2={x(mean)} y2={mid + 22} stroke={colors.volt} strokeWidth={2} strokeDasharray="3 3" />
          <Path
            d={`M${x(mean)} ${mid - 9} l8 9 l-8 9 l-8 -9 z`}
            fill={colors.volt}
            stroke={colors.ground}
            strokeWidth={2}
          />
          {dots.map(({ v, px, dy }) => (
            <React.Fragment key={v.id}>
              <Line x1={px} y1={mid} x2={px} y2={mid + dy} stroke={sourceColor(order.indexOf(v.id))} strokeWidth={1.5} />
              <Circle cx={px} cy={mid + dy} r={7} fill={sourceColor(order.indexOf(v.id))} stroke={colors.ground} strokeWidth={2} />
            </React.Fragment>
          ))}
          <SvgText x={pad} y={H - 2} fontSize={11} fill={colors.faint} fontFamily={fonts.body}>
            #{Math.round(lo)}
          </SvgText>
          <SvgText x={w - pad} y={H - 2} fontSize={11} fill={colors.faint} textAnchor="end" fontFamily={fonts.body}>
            #{Math.round(hi)}
          </SvgText>
        </Svg>
      )}
      <Text style={styles.legend}>◆ consensus #{mean}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  legend: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.volt, textAlign: 'center', marginTop: 2 },
});
