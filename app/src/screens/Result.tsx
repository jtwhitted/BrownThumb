import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';
import { colors, fonts } from '../theme';
import { AnalysisView } from '../components/AnalysisView';
import { Button, Label } from '../components/ui';

export function ResultScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Result'>) {
  const { analysis, photoUri } = route.params;
  const found = analysis.isPlant && analysis.plant && analysis.health;

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Label>Identification</Label>
        {found ? (
          <AnalysisView analysis={analysis} photoUri={photoUri} />
        ) : (
          <View style={{ gap: 12, paddingTop: 24 }}>
            <Text style={styles.title}>We couldn't find a plant.</Text>
            <Text style={styles.body}>
              {analysis.message ?? 'Try again with the plant filling more of the frame, in good light.'}
            </Text>
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {found ? (
          <>
            <Button title="Name your plant" onPress={() => navigation.navigate('Name', { photoUri, analysis })} />
            <Button title="Scan again" variant="quiet" onPress={() => navigation.replace('Scan')} />
          </>
        ) : (
          <Button title="Try again" onPress={() => navigation.replace('Scan')} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  scroll: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 24, gap: 18 },
  title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: colors.muted },
  footer: { paddingHorizontal: 28, paddingTop: 12, paddingBottom: 12, gap: 4, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.ground },
});
