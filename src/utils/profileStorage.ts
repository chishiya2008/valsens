import {
  CrosshairSettings,
  DEFAULT_CROSSHAIR,
  EnemyHighlightColor,
  PlayerProfile,
} from '../types/sensitivity';

const PROFILES_KEY = 'valsens_profiles_v1';
const ACTIVE_PROFILE_KEY = 'valsens_active_profile_v1';
const ONBOARDING_KEY = 'valsens_onboarding_done_v1';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultProfile(overrides?: Partial<PlayerProfile>): PlayerProfile {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    name: 'Profil Principal',
    role: 'Duelliste',
    dpi: 800,
    valorantSens: 0.35,
    scopedSens: 1.0,
    pollingRateHz: 1000,
    gripStyle: 'Claw',
    mousepadSize: 'Large (450×400 mm)',
    adaptiveDuelZonePct: 22,
    enemyHighlight: 'red',
    crosshair: { ...DEFAULT_CROSSHAIR },
    updatedAt: now,
    drills: [],
    ...overrides,
  };
}

export function loadProfiles(): PlayerProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) =>
        createDefaultProfile({
          id: typeof item.id === 'string' && item.id ? item.id : generateId(),
          name: typeof item.name === 'string' && item.name ? item.name : 'Profil Principal',
          role:
            item.role === 'Duelliste' ||
            item.role === 'Contrôleur' ||
            item.role === 'Initiateur' ||
            item.role === 'Sentinelle' ||
            item.role === 'Polyvalent'
              ? item.role
              : 'Duelliste',
          dpi: typeof item.dpi === 'number' && Number.isFinite(item.dpi) ? item.dpi : 800,
          valorantSens:
            typeof item.valorantSens === 'number' && Number.isFinite(item.valorantSens)
              ? item.valorantSens
              : 0.35,
          scopedSens:
            typeof item.scopedSens === 'number' && Number.isFinite(item.scopedSens)
              ? item.scopedSens
              : 1.0,
          pollingRateHz:
            typeof item.pollingRateHz === 'number' && Number.isFinite(item.pollingRateHz)
              ? item.pollingRateHz
              : 1000,
          gripStyle:
            item.gripStyle === 'Claw' ||
            item.gripStyle === 'Palm' ||
            item.gripStyle === 'Fingertip' ||
            item.gripStyle === 'Relaxed Claw'
              ? item.gripStyle
              : 'Claw',
          mousepadSize:
            typeof item.mousepadSize === 'string' && item.mousepadSize
              ? item.mousepadSize
              : 'Large (450×400 mm)',
          adaptiveDuelZonePct:
            typeof item.adaptiveDuelZonePct === 'number' &&
            Number.isFinite(item.adaptiveDuelZonePct)
              ? item.adaptiveDuelZonePct
              : 22,
          enemyHighlight:
            item.enemyHighlight === 'red' ||
            item.enemyHighlight === 'purple' ||
            item.enemyHighlight === 'yellow'
              ? (item.enemyHighlight as EnemyHighlightColor)
              : 'red',
          crosshair:
            item.crosshair && typeof item.crosshair === 'object'
              ? {
                  ...DEFAULT_CROSSHAIR,
                  ...(item.crosshair as Partial<CrosshairSettings>),
                }
              : { ...DEFAULT_CROSSHAIR },
          updatedAt:
            typeof item.updatedAt === 'string' && item.updatedAt
              ? item.updatedAt
              : new Date().toISOString(),
          drills: Array.isArray(item.drills) ? item.drills : [],
          lastAnalysis:
            item.lastAnalysis && typeof item.lastAnalysis === 'object'
              ? (item.lastAnalysis as PlayerProfile['lastAnalysis'])
              : undefined,
        })
      );
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: PlayerProfile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.error('Impossible de sauvegarder les profils:', err);
  }
}

export function loadActiveProfileId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProfileId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, 'true');
  } catch {
    // ignore storage errors
  }
}
