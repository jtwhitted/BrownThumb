import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';
import { LogoMark } from './Logo';
import { colors, fonts } from '../theme';

/** The mark pops in, wobbles once like a ball off a rim, then the screen lifts away. */
export function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [pop]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(onDone);
    }, 900);
    return () => clearTimeout(t);
  }, [ready, fade, onDone]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const rotate = pop.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] });

  return (
    <Animated.View style={[styles.wrap, { opacity: fade }]} pointerEvents="none">
      <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
        <LogoMark size={104} />
      </Animated.View>
      <Animated.Text style={[styles.title, { opacity: pop }]}>SMASHER</Animated.Text>
      <Text style={styles.sub}>FANTASY RANKINGS, COMBINED</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.ground, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.chalk, letterSpacing: 4, marginTop: 14 },
  sub: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted, letterSpacing: 3 },
});
