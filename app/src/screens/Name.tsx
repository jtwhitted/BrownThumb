import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createPlantWithScan, listPlants } from '../db';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import type { PlantRecord } from '../types';
import { Button, Chip, Label, Plate } from '../components/ui';

// Used only when the model sends no ideas of its own.
const FALLBACK_NAMES = ['Monty', 'Hortense', 'Delilah', 'Fernando', 'Mona', 'Percy', 'Clementine', 'Gus', 'Olive', 'Winston'];

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const LOCATIONS = ['Living room', 'Bedroom', 'Kitchen', 'Office', 'Outdoors'];
const DRAINAGE: { key: PlantRecord['drainage']; label: string }[] = [
  { key: 'yes', label: 'Yes' },
  { key: 'no', label: 'No' },
  { key: 'unsure', label: 'Not sure' },
];

export function NameScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Name'>) {
  const { analysis, photoUri } = route.params;
  const [name, setName] = useState('');
  const [taken, setTaken] = useState<string[] | null>(null);

  // Don't suggest a name that another plant in the garden already has.
  useEffect(() => {
    listPlants().then((plants) => setTaken(plants.map((p) => p.name.toLowerCase())));
  }, []);

  const ideas = useMemo(() => {
    if (taken === null) return []; // wait for the garden to load so the chips don't reshuffle
    const own = (analysis.nameIdeas ?? []).filter((n) => !taken.includes(n.toLowerCase()));
    // Top up from the stock list so there are always a few to choose from.
    const stock = shuffled(FALLBACK_NAMES).filter((n) => !taken.includes(n.toLowerCase()) && !own.includes(n));
    return shuffled(own).concat(own.length >= 4 ? [] : stock).slice(0, 6);
  }, [analysis.nameIdeas, taken]);
  const [location, setLocation] = useState(LOCATIONS[0]!);
  const [drainage, setDrainage] = useState<PlantRecord['drainage']>('unsure');
  const [saving, setSaving] = useState(false);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const id = await createPlantWithScan({ name: trimmed, location, drainage, photoUri, analysis });
      navigation.reset({ index: 1, routes: [{ name: 'Home' }, { name: 'Plant', params: { id } }] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <Plate uri={photoUri} width={76} height={96} />
            <Text style={[styles.title, { flex: 1 }]}>Every plant deserves a name.</Text>
          </View>

          <View style={{ gap: 8 }}>
            <Label>Name</Label>
            <View style={styles.inputWrap}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Give it a name"
                placeholderTextColor="#7A7F74"
                accessibilityLabel="Plant name"
                maxLength={32}
                style={styles.input}
                selectionColor={colors.forest}
                returnKeyType="done"
              />
              <Text style={styles.sci}>{analysis.plant?.commonName}</Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Label>Ideas for this plant</Label>
            <View style={styles.wrap}>
              {ideas.map((s) => (
                <Chip key={s} title={s} selected={name === s} onPress={() => setName(s)} />
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Label>Where does it live?</Label>
            <View style={styles.wrap}>
              {LOCATIONS.map((l) => (
                <Chip key={l} title={l} selected={location === l} onPress={() => setLocation(l)} />
              ))}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Label>Does the pot have drainage holes?</Label>
            <View style={styles.wrap}>
              {DRAINAGE.map((d) => (
                <Chip key={d.key} title={d.label} selected={drainage === d.key} onPress={() => setDrainage(d.key)} />
              ))}
            </View>
            <Text style={styles.note}>This helps us give better watering advice. We'll check your photo for clues too.</Text>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Button title={name.trim() ? `Save ${name.trim()}` : 'Give it a name first'} onPress={save} disabled={!name.trim() || saving} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 20, paddingBottom: 24, gap: 24 },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: colors.ink },
  inputWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1.5, borderBottomColor: colors.forest },
  input: { flex: 1, fontFamily: fonts.display, fontSize: 40, color: colors.ink, paddingVertical: 4 },
  sci: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.muted, maxWidth: 130, textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { fontFamily: fonts.displayItalic, fontSize: 16, lineHeight: 22, color: colors.muted },
  footer: { paddingHorizontal: 28, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.ground },
});
