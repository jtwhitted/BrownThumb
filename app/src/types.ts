export type PlantInfo = {
  commonName: string;
  scientificName: string;
  /** 0 to 1 */
  confidence: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  indoor: boolean;
  petToxic: boolean;
  light: string;
  water: string;
  humidity: string;
  matureSize: string;
};

export type Observation = { title: string; detail: string };

export type PlanStep = {
  when: 'today' | 'this_week' | 'ongoing';
  title: string;
  detail: string;
};

export type Health = {
  status: 'healthy' | 'needs_attention' | 'unhealthy';
  headline: string;
  summary: string;
  observations: Observation[];
  plan: PlanStep[];
  avoid: string[];
};

/** What the vision model returns for one photograph. */
export type Analysis = {
  isPlant: boolean;
  /** Set when isPlant is false, or when the photo is too poor to assess. */
  message?: string;
  plant?: PlantInfo;
  health?: Health;
};

export type PlantRecord = {
  id: number;
  name: string;
  commonName: string;
  scientificName: string;
  location: string;
  drainage: 'yes' | 'no' | 'unsure';
  createdAt: number;
};

export type ScanRecord = {
  id: number;
  plantId: number;
  photoUri: string;
  analysis: Analysis;
  createdAt: number;
};
