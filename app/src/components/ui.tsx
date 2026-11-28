import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '../theme';

export function Label({ children, color = colors.brass, style }: { children: React.ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, { color }, style]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'solid',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'solid' | 'outline' | 'quiet';
  disabled?: boolean;
}) {
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        solid && { backgroundColor: colors.forest },
        variant === 'outline' && { borderWidth: 1, borderColor: colors.forest },
        variant === 'quiet' && { height: 44 },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 },
      ]}
    >
      <Text
        style={
          variant === 'quiet'
            ? { fontFamily: fonts.displayItalic, fontSize: 18, color: colors.muted }
            : [styles.buttonText, { color: solid ? colors.cream : colors.forest }]
        }
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.forest, borderColor: colors.forest }]}
    >
      <Text style={{ fontFamily: fonts.body, fontSize: 14, color: selected ? colors.cream : colors.ink }}>{title}</Text>
    </Pressable>
  );
}

export function Tag({ title, tone = 'neutral' }: { title: string; tone?: 'good' | 'neutral' | 'warn' }) {
  const color = tone === 'good' ? colors.forest : tone === 'warn' ? colors.oxblood : colors.muted;
  const border = tone === 'neutral' ? colors.border : color;
  return (
    <View style={{ borderWidth: 1, borderColor: border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 2 }}>
      <Label color={color}>{title}</Label>
    </View>
  );
}

/** Botanical line drawing used as a stand-in for a plant with no photograph. */
export function Leaf({ size = 60, tint = colors.leaf }: { size?: number; tint?: string }) {
  return (
    <Svg width={size} height={(size * 150) / 140} viewBox="0 0 140 150">
      <Path d="M66 148C68 136 70 128 70 120" fill="none" stroke={colors.forest} strokeWidth={1.4} />
      <Path
        d="M70 10C30 12 12 50 28 84C38 104 58 114 70 120C82 114 102 104 112 84C128 50 110 12 70 10Z"
        fill={tint}
        stroke={colors.forest}
        strokeWidth={1.4}
      />
      <Path
        d="M70 14V120M70 40C56 40 42 46 32 58M70 62C56 62 44 68 36 80M70 84C60 84 50 90 44 98M70 40C84 40 98 46 108 58M70 62C84 62 96 68 104 80M70 84C80 84 90 90 96 98"
        fill="none"
        stroke={colors.forest}
        strokeWidth={1}
      />
    </Svg>
  );
}

/** A framed photograph, falling back to the line drawing when there is none. */
export function Plate({ uri, width, height }: { uri?: string; width: number | `${number}%`; height: number }) {
  return (
    <View style={[styles.plate, { width, height }]}>
      <View style={styles.plateInner}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <Leaf size={Math.min(height * 0.6, 120)} />
        )}
      </View>
    </View>
  );
}

export const rule: ViewStyle = { height: 1, backgroundColor: colors.rule };

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bodyStrong, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase' },
  button: { height: 54, borderRadius: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontFamily: fonts.bodyStrong, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  plate: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.sage, padding: 8 },
  plateInner: { flex: 1, borderWidth: 1, borderColor: colors.brassLine, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
