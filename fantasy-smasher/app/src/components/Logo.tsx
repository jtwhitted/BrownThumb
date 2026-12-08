import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, fonts } from '../theme';

/** A ball in mid-smash: a rounded tile, a ball with seams, and three little impact ticks. */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Fantasy Smasher logo">
      <Rect x={2} y={2} width={60} height={60} rx={17} fill={colors.volt} />
      <Circle cx={29} cy={36} r={17} fill="none" stroke={colors.voltInk} strokeWidth={4} />
      <Path d="M13 31 C23 40 36 40 45 31" fill="none" stroke={colors.voltInk} strokeWidth={3} strokeLinecap="round" />
      <Path d="M29 19 C25 29 25 43 29 53" fill="none" stroke={colors.voltInk} strokeWidth={3} strokeLinecap="round" />
      <Path d="M45 17 L51 11 M50 23 L58 21 M39 12 L41 5" stroke={colors.voltInk} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <View style={styles.row}>
      <LogoMark size={size * 1.35} />
      <View style={styles.words}>
        <Text style={[styles.top, { fontSize: size * 0.52 }]}>FANTASY</Text>
        <Text style={[styles.bottom, { fontSize: size }]}>SMASHER</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { justifyContent: 'center' },
  top: { fontFamily: fonts.displaySemi, color: colors.volt, letterSpacing: 4, lineHeight: 18 },
  bottom: { fontFamily: fonts.display, color: colors.chalk, letterSpacing: 1.5, lineHeight: 32 },
});
