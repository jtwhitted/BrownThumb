import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path } from 'react-native-svg';
import { colors, fonts } from '../theme';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** Progress of the part of the animation that runs between times a and b (each 0 to 1). */
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeBack = (p: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); // a little overshoot, like a leaf popping open
};

const FULL_MS = 2400;
const REPEAT_MS = 1400;
const SEEN_KEY = 'brownthumb-seen-splash';

/** Shorter on later launches, so it charms the first time and never nags. */
function durationForThisLaunch(): number {
  if (Platform.OS !== 'web') return FULL_MS;
  try {
    const seen = window.localStorage.getItem(SEEN_KEY) === '1';
    window.localStorage.setItem(SEEN_KEY, '1');
    return seen ? REPEAT_MS : FULL_MS;
  } catch {
    return FULL_MS;
  }
}

// One monstera leaf, drawn in a 140x150 box with its stalk end at (70, 120).
function Leaf({ progress, x, y, angle, size, slits }: { progress: number; x: number; y: number; angle: number; size: number; slits?: boolean }) {
  if (progress <= 0) return null;
  const s = size * easeBack(progress);
  const a = angle * (0.35 + 0.65 * easeOut(progress)); // swings out as it opens
  return (
    <G transform={`translate(${x} ${y}) rotate(${a}) scale(${s}) translate(-70 -120)`} opacity={clamp(progress * 3)}>
      <Path
        d="M70 10C30 12 12 50 28 84C38 104 58 114 70 120C82 114 102 104 112 84C128 50 110 12 70 10Z"
        fill={colors.leaf}
        stroke={colors.forest}
        strokeWidth={2.2 / Math.max(size, 0.2)}
        strokeLinejoin="round"
      />
      {slits ? (
        // The deep cuts that make it a monstera. Young leaves are whole, so only the big one has them.
        <G stroke={colors.ground} strokeLinecap="butt" fill="none" strokeWidth={8}>
          <Path d="M6 47L56 60" />
          <Path d="M10 69L54 79" />
          <Path d="M24 91L58 97" />
          <Path d="M134 47L84 60" />
          <Path d="M130 69L86 79" />
          <Path d="M116 91L82 97" />
        </G>
      ) : null}
      <Path d="M70 15V118" stroke={colors.forest} strokeWidth={1.6 / Math.max(size, 0.2)} fill="none" strokeLinecap="round" />
    </G>
  );
}

/**
 * A seed drops, roots, sprouts and unfurls into a leaf, then the name fades in.
 * Taps skip it; people who have turned on "reduce motion" don't see it at all.
 */
export function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [t, setT] = useState(0);
  const [finished, setFinished] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const doneRef = useRef(false);

  const leave = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    Animated.timing(fade, { toValue: 0, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(onDone);
  };

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        doneRef.current = true;
        onDone();
        return;
      }
      const id = progress.addListener(({ value }) => setT(value));
      Animated.timing(progress, { toValue: 1, duration: durationForThisLaunch(), easing: Easing.linear, useNativeDriver: false }).start(
        ({ finished: ok }) => {
          progress.removeListener(id);
          if (ok) setFinished(true);
        },
      );
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wait for the app underneath to be ready, then hold the finished picture for a beat.
  useEffect(() => {
    if (!finished || !ready) return;
    const id = setTimeout(leave, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, ready]);

  const drop = easeOut(seg(t, 0, 0.14));
  const seedY = 112 + (186 - 112) * drop;
  const seedFade = 1 - seg(t, 0.3, 0.42);
  const ground = seg(t, 0.06, 0.2);
  const root = easeOut(seg(t, 0.2, 0.42));
  const stem = easeOut(seg(t, 0.3, 0.7));
  const titleIn = easeOut(seg(t, 0.82, 1));

  return (
    <Animated.View style={[styles.root, { opacity: fade }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Brown Thumb. Tap to skip." onPress={leave} style={styles.tap}>
        <Svg width={220} height={264} viewBox="0 0 200 240" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {/* soil line, drawn outwards from the middle */}
          <Line x1={100 - 54 * ground} x2={100 + 54 * ground} y1={190} y2={190} stroke={colors.brassLine} strokeWidth={2} strokeLinecap="round" />
          {/* root */}
          <Path
            d="M100 191C98 200 101 208 96 219"
            stroke={colors.brassLine}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
            strokeDasharray="32"
            strokeDashoffset={32 * (1 - root)}
          />
          {/* seed */}
          <Ellipse cx={100} cy={seedY} rx={7} ry={5} fill={colors.brassLine} opacity={seedFade} />
          {/* stem */}
          <Path
            d="M100 189C101 166 98 134 100 103"
            stroke={colors.forest}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeDasharray="92"
            strokeDashoffset={92 * (1 - stem)}
          />
          <Leaf progress={easeOut(seg(t, 0.5, 0.72))} x={100} y={152} angle={-58} size={0.22} />
          <Leaf progress={easeOut(seg(t, 0.58, 0.8))} x={100} y={130} angle={60} size={0.26} />
          <Leaf progress={seg(t, 0.68, 0.92)} x={100} y={104} angle={0} size={0.6} slits />
        </Svg>
        <View style={{ opacity: titleIn, transform: [{ translateY: (1 - titleIn) * 8 }], alignItems: 'center', gap: 6 }}>
          <Text style={styles.title}>Brown Thumb</Text>
          <Text style={styles.tag}>A gardener's companion</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.ground, zIndex: 100 },
  tap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, letterSpacing: 0.5 },
  tag: { fontFamily: fonts.bodyStrong, fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase', color: colors.brass },
});
