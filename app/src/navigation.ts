import type { Analysis } from './types';

export type RootStackParamList = {
  Home: undefined;
  /** With plantId, this is a re-scan that is compared against that plant's history. */
  Scan: { plantId?: number } | undefined;
  Result: { photoUri: string; analysis: Analysis; plantId?: number };
  Name: { photoUri: string; analysis: Analysis };
  Plant: { id: number };
  History: { id: number };
};
