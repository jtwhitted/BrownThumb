import type { Analysis } from './types';

export type RootStackParamList = {
  Home: undefined;
  Scan: undefined;
  Result: { photoUri: string; analysis: Analysis };
  Name: { photoUri: string; analysis: Analysis };
  Plant: { id: number };
};
