import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import type { Analysis, PlanStep } from '../types';
import { Label, Plate, Tag } from './ui';

const ROMAN = ['i.', 'ii.', 'iii.', 'iv.', 'v.', 'vi.', 'vii.', 'viii.', 'ix.', 'x.'];

const WHEN_LABEL: Record<PlanStep['when'], string> = {
  today: 'Today',
  this_week: 'This week',
  ongoing: 'Ongoing',
};

const STATUS_LABEL = {
  healthy: { text: 'Healthy', tone: 'good' },
  needs_attention: { text: 'Needs attention', tone: 'warn' },
  unhealthy: { text: 'Needs help', tone: 'warn' },
} as const;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Label>{label}</Label>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

/** Shows an identification and health assessment. Used on the result and plant screens. */
export function AnalysisView({ analysis, photoUri, title }: { analysis: Analysis; photoUri?: string; title?: string }) {
  const { plant, health } = analysis;
  if (!plant || !health) return null;
  const status = STATUS_LABEL[health.status];

  const groups: PlanStep['when'][] = ['today', 'this_week', 'ongoing'];
  let n = 0;

  return (
    <View style={{ gap: 22 }}>
      <Plate uri={photoUri} width="100%" height={220} />

      <View style={{ gap: 2 }}>
        <Text style={styles.name}>{title ?? plant.commonName}</Text>
        <Text style={styles.sci}>
          {title ? `${plant.commonName} · ` : ''}
          {plant.scientificName}
        </Text>
      </View>

      <View style={{ gap: 6 }}>
        <View style={styles.between}>
          <Label>Confidence</Label>
          <Text style={{ fontFamily: fonts.bodyStrong, fontSize: 13, color: colors.forest }}>
            {Math.round(plant.confidence * 100)}%
          </Text>
        </View>
        <View style={{ height: 3, backgroundColor: colors.rule }}>
          <View style={{ height: 3, width: `${Math.round(plant.confidence * 100)}%`, backgroundColor: colors.forest }} />
        </View>
      </View>

      <View style={styles.tags}>
        <Tag title={plant.difficulty === 'beginner' ? 'Beginner friendly' : plant.difficulty === 'intermediate' ? 'Some experience helps' : 'Challenging'} tone={plant.difficulty === 'beginner' ? 'good' : 'neutral'} />
        <Tag title={plant.indoor ? 'Indoor' : 'Outdoor'} />
        {plant.petToxic ? <Tag title="Toxic to pets" tone="warn" /> : null}
      </View>

      <View style={styles.facts}>
        <Fact label="Light" value={plant.light} />
        <Fact label="Water" value={plant.water} />
        <Fact label="Humidity" value={plant.humidity} />
        <Fact label="Mature size" value={plant.matureSize} />
      </View>

      <View style={{ gap: 10 }}>
        <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule, paddingVertical: 14, gap: 8 }}>
          <View style={{ alignSelf: 'flex-start' }}>
            <Tag title={status.text} tone={status.tone} />
          </View>
          <Text style={styles.headline}>{health.headline}</Text>
          <Text style={styles.body}>{health.summary}</Text>
        </View>
      </View>

      {health.observations.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Text style={styles.h2}>What we observe</Text>
          {health.observations.map((o, i) => (
            <View key={i} style={styles.obs}>
              <Text style={[styles.num, { color: colors.oxblood }]}>{i + 1}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.obsTitle}>{o.title}</Text>
                <Text style={styles.muted}>{o.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {health.plan.length > 0 ? (
        <View style={{ gap: 14 }}>
          <Text style={styles.h2}>Your plan</Text>
          {groups.map((g) => {
            const steps = health.plan.filter((s) => s.when === g);
            if (steps.length === 0) return null;
            return (
              <View key={g} style={{ gap: 12 }}>
                <Label>{WHEN_LABEL[g]}</Label>
                {steps.map((s) => (
                  <View key={s.title} style={{ flexDirection: 'row', gap: 10 }}>
                    <Text style={[styles.num, { width: 30 }]}>{ROMAN[n++] ?? `${n}.`}</Text>
                    <Text style={[styles.body, { flex: 1 }]}>
                      <Text style={{ fontFamily: fonts.bodyStrong }}>{s.title} </Text>
                      {s.detail}
                    </Text>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ) : null}

      {health.avoid.length > 0 ? (
        <View style={styles.avoid}>
          <Label color={colors.oxblood}>Please avoid</Label>
          {health.avoid.map((a, i) => (
            <Text key={i} style={[styles.body, { color: '#4A1F18' }]}>
              {a}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.display, fontSize: 46, lineHeight: 48, color: colors.ink },
  sci: { fontFamily: fonts.displayItalic, fontSize: 20, color: colors.muted },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule },
  fact: { width: '50%', paddingVertical: 12, paddingRight: 12, gap: 3 },
  factValue: { fontFamily: fonts.body, fontSize: 14, color: colors.ink, lineHeight: 20 },
  headline: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.ink },
  muted: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22, color: colors.muted },
  h2: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 8 },
  obs: { flexDirection: 'row', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.ruleSoft },
  obsTitle: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors.ink },
  num: { fontFamily: fonts.displayItalic, fontSize: 22, color: colors.brass, width: 20, lineHeight: 24 },
  avoid: { borderWidth: 1, borderColor: colors.oxblood, backgroundColor: colors.oxbloodTint, padding: 14, gap: 4 },
});
