import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { useInstall, type InstallHelp } from '../useInstall';
import { Button } from './ui';

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  linkText: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted, textDecorationLine: 'underline' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,28,23,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.ground, borderTopWidth: 1, borderTopColor: colors.brassLine, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 28, gap: 10 },
  kicker: { fontFamily: fonts.bodyStrong, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.brass },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, color: colors.ink },
  lead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.muted },
  num: { fontFamily: fonts.displayItalic, fontSize: 22, color: colors.brass, width: 28, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 26, color: colors.ink },
  strong: { fontFamily: fonts.bodyStrong },
  why: { fontFamily: fonts.displayItalic, fontSize: 17, lineHeight: 22, color: colors.muted, marginTop: 6 },
});

function ShareGlyph() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.forest} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 15V3M8 7l4-4 4 4" />
      <Path d="M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
    </Svg>
  );
}

function PlusGlyph() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.forest} strokeWidth={1.8} strokeLinecap="round">
      <Rect x={4} y={4} width={16} height={16} rx={3} />
      <Path d="M12 8v8M8 12h8" />
    </Svg>
  );
}

const STEPS: Record<InstallHelp, { title: string; lead?: string; steps: React.ReactNode[] }> = {
  'ios-safari': {
    title: 'Add it to your Home Screen',
    steps: [
      <Text key="1">
        Tap the <ShareGlyph /> <Text style={styles.strong}>Share</Text> button in Safari. If you don't see it, tap the ••• menu first.
      </Text>,
      <Text key="2">
        Scroll down and tap <PlusGlyph /> <Text style={styles.strong}>Add to Home Screen</Text>.
      </Text>,
      <Text key="3">
        Tap <Text style={styles.strong}>Add</Text>. Open Brown Thumb from your Home Screen from then on.
      </Text>,
    ],
  },
  'ios-other-browser': {
    title: 'Add it to your Home Screen',
    steps: [
      <Text key="1">
        Tap the <ShareGlyph /> <Text style={styles.strong}>Share</Text> button in your browser's toolbar or menu.
      </Text>,
      <Text key="2">
        Choose <PlusGlyph /> <Text style={styles.strong}>Add to Home Screen</Text>, then tap <Text style={styles.strong}>Add</Text>.
      </Text>,
    ],
  },
  'ios-in-app': {
    title: 'Open this in Safari first',
    lead: "This page is open inside another app, which can't add it to your Home Screen.",
    steps: [
      <Text key="1">Open this page in <Text style={styles.strong}>Safari</Text> (look for "Open in Browser" or the compass icon).</Text>,
      <Text key="2">
        Then tap <ShareGlyph /> <Text style={styles.strong}>Share</Text>, then <Text style={styles.strong}>Add to Home Screen</Text>.
      </Text>,
    ],
  },
  'android-menu': {
    title: 'Add it to your Home Screen',
    steps: [
      <Text key="1">
        Tap your browser's <Text style={styles.strong}>⋮ menu</Text> (top right).
      </Text>,
      <Text key="2">
        Choose <Text style={styles.strong}>Install app</Text> or <Text style={styles.strong}>Add to Home screen</Text>, then confirm.
      </Text>,
    ],
  },
};

const ROMAN = ['i.', 'ii.', 'iii.'];

/**
 * A small, quiet link that helps put the app on a phone's Home Screen. It appears only on phones,
 * only in a browser, and can be switched off for good.
 */
export function InstallLink() {
  const { visible, help, install, hideForever } = useInstall();
  const [open, setOpen] = useState(false);
  if (!visible || !help) return null;

  async function onPress() {
    const usedBrowserDialog = await install();
    if (!usedBrowserDialog) setOpen(true);
  }

  const content = STEPS[help];

  return (
    <>
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.link} hitSlop={6}>
        <Text style={styles.linkText}>Add to Home Screen</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close">
          <Pressable style={styles.sheet} onPress={() => undefined} accessibilityViewIsModal>
            <Text style={styles.kicker}>Install</Text>
            <Text style={styles.title}>{content.title}</Text>
            {content.lead ? <Text style={styles.lead}>{content.lead}</Text> : null}
            <View style={{ gap: 14, marginTop: 6 }}>
              {content.steps.map((step, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                  <Text style={styles.num}>{ROMAN[i]}</Text>
                  <Text style={[styles.body, { flex: 1 }]}>{step}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.why}>It opens full screen like an app, and keeps your plants saved.</Text>
            <View style={{ gap: 4, marginTop: 8 }}>
              <Button title="Got it" onPress={() => setOpen(false)} />
              <Button
                title="Don't show this again"
                variant="quiet"
                onPress={() => {
                  setOpen(false);
                  hideForever();
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
