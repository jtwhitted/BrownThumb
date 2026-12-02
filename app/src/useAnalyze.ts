import { useState } from 'react';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { IdentifyError, identifyPlant } from './api';
import { notify } from './dialogs';
import { buildHistory } from './history';
import { toBase64Jpeg } from './image';
import type { RootStackParamList } from './navigation';

/**
 * Sends a photo for identification and, on success, opens the result screen.
 * For a re-scan (plantId given) the plant's earlier scans are sent too, so the model can compare.
 */
export function useAnalyze(navigation: NativeStackNavigationProp<RootStackParamList, 'Scan'>, plantId?: number) {
  const [busy, setBusy] = useState(false);

  async function analyze(uri: string) {
    setBusy(true);
    try {
      const base64 = await toBase64Jpeg(uri, 1280);
      const history = plantId ? await buildHistory(plantId) : undefined;
      const analysis = await identifyPlant(base64, history);
      navigation.replace('Result', { photoUri: uri, analysis, plantId });
    } catch (e) {
      notify('We could not read that photo', e instanceof IdentifyError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return { busy, analyze };
}
