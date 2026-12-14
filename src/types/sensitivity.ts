export type AppTab = 'profil' | 'calibration' | 'analyse' | 'convertisseur';

export type DrillMode = 'micro_headshot' | 'strafe_duel' | 'wide_flick';

export type GripStyle = 'Claw' | 'Palm' | 'Fingertip' | 'Relaxed Claw';

export type ValorantRole = 'Duelliste' | 'Contrôleur' | 'Initiateur' | 'Sentinelle' | 'Polyvalent';

export interface ShotSample {
  tMs: number;
  result: 'head' | 'body' | 'cover' | 'miss';
  yawOffsetDeg: number; // + right of head, - left of head
  pitchOffsetDeg: number; // + above head, - below head
  headDistCm: number;
}

export interface TrajectoryPoint {
  tMs: number;
  errYawDeg: number; // signed yaw error relative to bot head
  errPitchDeg: number; // signed pitch error relative to bot head
  speedDegPerSec: number;
}

export interface EngagementTrace {
  index: number;
  agentName: string;
  mapName: string;
  distanceM: number;
  preSpawnYawOffsetDeg: number;
  preSpawnPitchOffsetDeg: number;
  requiredFlickDeg: number;
  reactionLatencyMs: number;
  firstShotMs: number;
  timeToKillMs: number;
  killZone: 'head' | 'body';
  peakSpeedDegPerSec: number;
  overshootDeg: number;
  undershootStopDeg: number;
  pathEfficiencyPct: number;
  shots: ShotSample[];
  trajectory: TrajectoryPoint[];
}

export interface DrillTelemetrySummary {
  avgPreSpawnErrorDeg: number;
  avgPreSpawnPitchBiasDeg: number; // + looking above head level, - below head level
  avgReactionLatencyMs: number;
  avgFirstShotMs: number;
  avgMicroCorrectionMs: number;
  avgShotYawBiasDeg: number;
  avgShotPitchBiasDeg: number;
  avgHeadDistCm: number;
  avgPathEfficiencyPct: number;
  avgPeakSpeedDegPerSec: number;
  avgOvershootDeg: number;
  shotBreakdown: {
    head: number;
    body: number;
    cover: number;
    miss: number;
  };
}

export interface DrillResult {
  id: string;
  timestamp: string;
  mode: DrillMode;
  modeLabel: string;
  accuracyPct: number;
  headshotPct: number;
  avgTimeMs: number;
  overshootPct: number;
  undershootPct: number;
  jitterPx: number;
  targetsHit: number;
  totalShots: number;
  adaptivePreview: boolean;
  dpiAtTest: number;
  sensAtTest: number;
  mapId?: string;
  telemetrySummary?: DrillTelemetrySummary;
  engagements?: EngagementTrace[];
}

export interface AiAnalysisResult {
  generatedAt: string;
  diagnosisTitle: string;
  diagnosisSummary: string;
  preSpawnAnalysis?: string;
  mouseTrajectoryAnalysis?: string;
  shotPlacementAnalysis?: string;
  tendency: 'Trop rapide' | 'Optimale' | 'Trop lente' | 'Instable' | string;
  recommendedDpi: number;
  recommendedSens: number;
  recommendedScopedSens: number;
  curveSuggestion: string;
  screenshotObservation?: string;
  trainingPlan: string[];
}

export type EnemyHighlightColor = 'red' | 'purple' | 'yellow';

export interface CrosshairSettings {
  color: string;
  outlines: boolean;
  outlineOpacity: number;
  outlineThickness: number;
  centerDot: boolean;
  centerDotSize: number;
  centerDotOpacity: number;
  innerLines: boolean;
  innerOpacity: number;
  innerLength: number;
  innerThickness: number;
  innerOffset: number;
  outerLines: boolean;
  outerOpacity: number;
  outerLength: number;
  outerThickness: number;
  outerOffset: number;
}

export const DEFAULT_CROSSHAIR: CrosshairSettings = {
  color: '#00FFFF',
  outlines: true,
  outlineOpacity: 0.85,
  outlineThickness: 1,
  centerDot: false,
  centerDotSize: 2,
  centerDotOpacity: 1,
  innerLines: true,
  innerOpacity: 1,
  innerLength: 4,
  innerThickness: 2,
  innerOffset: 2,
  outerLines: false,
  outerOpacity: 0.5,
  outerLength: 2,
  outerThickness: 2,
  outerOffset: 8,
};

export interface CrosshairPreset {
  id: string;
  label: string;
  description: string;
  settings: CrosshairSettings;
}

export const CROSSHAIR_PRESETS: CrosshairPreset[] = [
  {
    id: 'tenz_cyan',
    label: 'TenZ Cyan (1-4-2-2)',
    description: 'Croix cyan compacte avec contour fin pour le tracking et les flicks.',
    settings: {
      ...DEFAULT_CROSSHAIR,
      color: '#00FFFF',
      outlines: true,
      outlineOpacity: 0.65,
      outlineThickness: 1,
      centerDot: false,
      innerLines: true,
      innerLength: 4,
      innerThickness: 2,
      innerOffset: 2,
    },
  },
  {
    id: 'demon1_dot',
    label: 'Demon1 Point / Micro',
    description: 'Point central net blanc + micro-lignes serrées pour un tap précis.',
    settings: {
      ...DEFAULT_CROSSHAIR,
      color: '#FFFFFF',
      outlines: true,
      outlineOpacity: 0.9,
      outlineThickness: 1,
      centerDot: true,
      centerDotSize: 2,
      centerDotOpacity: 1,
      innerLines: true,
      innerLength: 2,
      innerThickness: 2,
      innerOffset: 1,
    },
  },
  {
    id: 'aspas_green',
    label: 'aspas Vert (1-4-2-0)',
    description: 'Croix verte fermée sans espace central, idéale pour les duels agressifs.',
    settings: {
      ...DEFAULT_CROSSHAIR,
      color: '#22FF55',
      outlines: false,
      centerDot: false,
      innerLines: true,
      innerLength: 4,
      innerThickness: 2,
      innerOffset: 0,
    },
  },
  {
    id: 'less_precision',
    label: 'Less Précis (1-3-1-2)',
    description: 'Lignes ultra-fines de 1px pour garder une visibilité maximale sur les têtes.',
    settings: {
      ...DEFAULT_CROSSHAIR,
      color: '#00FFFF',
      outlines: true,
      outlineOpacity: 0.5,
      outlineThickness: 1,
      centerDot: false,
      innerLines: true,
      innerLength: 3,
      innerThickness: 1,
      innerOffset: 2,
    },
  },
  {
    id: 'dot_pure',
    label: 'Point pur (Dot)',
    description: 'Point unique cerclé de noir pour aligner les one-taps longue distance.',
    settings: {
      ...DEFAULT_CROSSHAIR,
      color: '#FF4655',
      outlines: true,
      outlineOpacity: 1,
      outlineThickness: 1,
      centerDot: true,
      centerDotSize: 3,
      centerDotOpacity: 1,
      innerLines: false,
      outerLines: false,
    },
  },
];

export interface PlayerProfile {
  id: string;
  name: string;
  role: ValorantRole;
  dpi: number;
  valorantSens: number;
  scopedSens: number;
  pollingRateHz: number;
  gripStyle: GripStyle;
  mousepadSize: string;
  adaptiveDuelZonePct: number;
  enemyHighlight: EnemyHighlightColor;
  crosshair: CrosshairSettings;
  updatedAt: string;
  drills: DrillResult[];
  lastAnalysis?: AiAnalysisResult;
}

// Valorant yaw = 0.07 deg/count -> cm/360 = (360 / (dpi * sens * 0.07)) * 2.54 = 13062.857 / eDPI
export function computeEdpi(dpi: number, sens: number): number {
  return Math.round(dpi * sens * 10) / 10;
}

export function matchesProfileSetup(
  drill: DrillResult,
  dpi: number,
  valorantSens: number
): boolean {
  return drill.dpiAtTest === dpi && Math.abs(drill.sensAtTest - valorantSens) < 0.0005;
}

export function computeCmPer360(dpi: number, sens: number): number {
  const edpi = dpi * sens;
  if (edpi <= 0) return 0;
  return Math.round(((360 / (edpi * 0.07)) * 2.54) * 10) / 10;
}

export function computeInPer360(dpi: number, sens: number): number {
  const edpi = dpi * sens;
  if (edpi <= 0) return 0;
  return Math.round((360 / (edpi * 0.07)) * 10) / 10;
}

export function classifyEdpi(edpi: number): {
  label: string;
  tone: 'emerald' | 'amber' | 'crimson';
  detail: string;
} {
  if (edpi < 180) {
    return {
      label: 'Très basse',
      tone: 'amber',
      detail: 'Exige de très grands mouvements du bras pour les rotations à 180°.',
    };
  }
  if (edpi <= 320) {
    return {
      label: 'Zone Pro optimale',
      tone: 'emerald',
      detail: 'Plage privilégiée par la majorité des joueurs compétitifs Valorant.',
    };
  }
  if (edpi <= 440) {
    return {
      label: 'Modérée à rapide',
      tone: 'amber',
      detail: 'Adaptée aux duellistes agressifs mais exige une grande maîtrise du poignet.',
    };
  }
  return {
    label: 'Très élevée',
    tone: 'crimson',
    detail: 'Risque fort d’overshoot et de tremblements sur les duels longue distance.',
  };
}

export interface ProBenchmark {
  player: string;
  team: string;
  role: ValorantRole;
  dpi: number;
  sens: number;
  edpi: number;
}

export const PRO_BENCHMARKS: ProBenchmark[] = [
  { player: 'TenZ', team: 'SEN', role: 'Duelliste', dpi: 1600, sens: 0.22, edpi: 352 },
  { player: 'aspas', team: 'MIBR', role: 'Duelliste', dpi: 800, sens: 0.4, edpi: 320 },
  { player: 'Derke', team: 'VIT', role: 'Duelliste', dpi: 800, sens: 0.37, edpi: 296 },
  { player: 'Less', team: 'VIT', role: 'Sentinelle', dpi: 800, sens: 0.27, edpi: 216 },
  { player: 'nAts', team: 'TL', role: 'Sentinelle', dpi: 800, sens: 0.49, edpi: 392 },
  { player: 'Chronicle', team: 'FNC', role: 'Initiateur', dpi: 800, sens: 0.27, edpi: 216 },
  { player: 'Boaster', team: 'FNC', role: 'Contrôleur', dpi: 800, sens: 0.25, edpi: 200 },
  { player: 'MaKo', team: 'DRX', role: 'Contrôleur', dpi: 400, sens: 0.56, edpi: 224 },
];

export interface GameConversion {
  id: string;
  name: string;
  yaw: number;
  sensMultiplierFromVal: number;
}

export const GAME_CONVERSIONS: GameConversion[] = [
  { id: 'valorant', name: 'Valorant', yaw: 0.07, sensMultiplierFromVal: 1 },
  { id: 'cs2', name: 'Counter-Strike 2 / Apex Legends', yaw: 0.022, sensMultiplierFromVal: 0.07 / 0.022 },
  { id: 'ow2', name: 'Overwatch 2 / Call of Duty', yaw: 0.0066, sensMultiplierFromVal: 0.07 / 0.0066 },
  { id: 'r6', name: 'Rainbow Six Siege (Multiplier 0.02)', yaw: 0.00572958, sensMultiplierFromVal: 0.07 / 0.00572958 },
  { id: 'fortnite', name: 'Fortnite (% slider)', yaw: 0.5555, sensMultiplierFromVal: (0.07 / 0.5555) * 100 },
];
