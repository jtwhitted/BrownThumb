import React from 'react';
import { View } from 'react-native';
import { colors } from '../theme';
import { Label, Plate } from './ui';

/** Two photographs side by side, earlier on the left. */
export function BeforeAfter({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before?: string;
  after?: string;
  beforeLabel: string;
  afterLabel: string;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1, gap: 6 }}>
        <Plate uri={before} width="100%" height={180} />
        <Label color={colors.muted}>{beforeLabel}</Label>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Plate uri={after} width="100%" height={180} />
        <Label color={colors.forest}>{afterLabel}</Label>
      </View>
    </View>
  );
}
