import React from 'react';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { SportId } from '../types';

/** Simple line icons, drawn to read as the game without looking like any one league's logo. */
export function SportIcon({ sport, size = 44, color = '#F3F7FC' }: { sport: SportId; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {sport === 'nfl' && (
        <G rotation={-35} origin="24, 24">
          <Ellipse cx={24} cy={24} rx={20} ry={12} {...p} />
          <Path d="M13 19 C15 22 15 26 13 29 M35 19 C33 22 33 26 35 29" {...p} />
          <Path d="M18 24 H30 M21 20.5 V27.5 M25 20.5 V27.5 M29 20.5 V27.5" {...p} />
        </G>
      )}
      {sport === 'nba' && (
        <>
          <Circle cx={24} cy={24} r={17} {...p} />
          <Path d="M24 7 V41 M7 24 H41" {...p} />
          <Path d="M11 11 C19 18 19 30 11 37 M37 11 C29 18 29 30 37 37" {...p} />
        </>
      )}
      {sport === 'mlb' && (
        <>
          <Circle cx={24} cy={24} r={17} {...p} />
          <Path d="M14 10 C21 17 21 31 14 38 M34 10 C27 17 27 31 34 38" {...p} />
          <Path d="M17 16 L20 15 M18 22 L21 22 M18 28 L21 29 M31 16 L28 15 M30 22 L27 22 M30 28 L27 29" {...p} />
        </>
      )}
      {sport === 'nhl' && (
        <>
          <Ellipse cx={24} cy={18} rx={15} ry={6.5} {...p} />
          <Path d="M9 18 V28 C9 32 16 35 24 35 C32 35 39 32 39 28 V18" {...p} />
          <Path d="M13 41 H35" {...p} />
        </>
      )}
    </Svg>
  );
}
