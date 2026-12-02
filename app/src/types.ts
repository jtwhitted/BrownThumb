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

export type Change = {
  kind: 'improved' | 'worse' | 'new_issue' | 'unchanged';
  title: string;
  detail: string;
};

/** How the plant has changed since earlier scans. Present only on re-scans. */
export type Comparison = {
  samePlant: boolean;
  headline: string;
  changes: Change[];
};

/** What the vision model returns for one photograph. */
export type Analysis = {
  isPlant: boolean;
  /** Set when isPlant is false, or when the photo is too poor to assess. */
  message?: string;
  plant?: PlantInfo;
  health?: Health;
  comparison?: Comparison;
  /** Other likely plants, offered when the model is not sure. */
  alternatives?: { commonName: string; scientificName: string }[];
  /** Names the model suggests for this particular plant. */
  nameIdeas?: string[];
  /** True when the owner picked the plant rather than the model. */
  userCorrected?: boolean;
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
  /** Indexes into analysis.health.plan that the owner has ticked off. */
  completedSteps: number[];
  createdAt: number;
};

/** What the app sends along with a re-scan so the model can compare with the past. */
export type HistoryPayload = {
  plantName: string;
  scans: {
    takenAt: number;
    status: string;
    headline: string;
    summary: string;
    observations: string[];
    plan: { when: string; title: string; done: boolean }[];
    /** Base64 JPEG, only for the most recent earlier scans. */
    image?: string;
  }[];
};
