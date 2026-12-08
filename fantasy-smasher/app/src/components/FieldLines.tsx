import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { colors } from '../theme';

/** Faint court/field markings (a centre circle and halfway line) that suit every sport. */
export function FieldLines({ opacity = 0.35 }: { opacity?: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
        <Rect x={20} y={20} width={360} height={760} rx={28} fill="none" stroke={colors.line} strokeWidth={2} />
        <Line x1={20} y1={400} x2={380} y2={400} stroke={colors.line} strokeWidth={2} />
        <Circle cx={200} cy={400} r={86} fill="none" stroke={colors.line} strokeWidth={2} />
        <Circle cx={200} cy={400} r={5} fill={colors.line} />
      </Svg>
    </View>
  );
}
