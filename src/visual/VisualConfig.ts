import { storageAdapter } from '../platform/StorageAdapter';

export interface VisualConfig {
  presetName: string;
  // Arena & Palette
  bgTop: string;
  bgBottom: string;
  ambientParticles: number; // 0..1
  groundColor: string;
  groundAccent: string;
  platformColor: string;
  playerColor: string;
  playerAccent: string;
  playerProjectileColor: string;
  enemyColor: string;
  enemyAccent: string;
  enemyProjectileColor: string;
  soulColor: string;
  outlineEnabled: boolean;
  outlineColor: string;

  // Readability & VFX
  playerProjectileOpacity: number; // 0.1..1
  particleDensity: number; // 0..2
  trailLength: number; // 0..1
  showDamageNumbers: boolean;
  showHitboxes: boolean;

  // Camera & Post-FX
  screenShake: number; // 0..2
  hitstop: number; // 0..1.5
  bloomStrength: number; // 0..2
  pixelateSize: number; // 1..8
  scanlines: number; // 0..1
  vignette: number; // 0..1
  saturation: number; // 0..2
  contrast: number; // 0.5..1.8
  brightness: number; // 0.5..1.6
}

export const DEFAULT_VISUAL_CONFIG: VisualConfig = {
  presetName: 'Arcano Neon',
  bgTop: '#09091a',
  bgBottom: '#1c1033',
  ambientParticles: 0.7,
  groundColor: '#16132b',
  groundAccent: '#7c3aed',
  platformColor: '#2b2250',
  playerColor: '#38bdf8',
  playerAccent: '#c084fc',
  playerProjectileColor: '#22d3ee',
  enemyColor: '#f43f5e',
  enemyAccent: '#fb923c',
  enemyProjectileColor: '#ff2e63',
  soulColor: '#34d399',
  outlineEnabled: true,
  outlineColor: '#ffffff',

  playerProjectileOpacity: 0.88,
  particleDensity: 1.0,
  trailLength: 0.7,
  showDamageNumbers: true,
  showHitboxes: false,

  screenShake: 0.85,
  hitstop: 0.4,
  bloomStrength: 0.85,
  pixelateSize: 1,
  scanlines: 0.0,
  vignette: 0.35,
  saturation: 1.1,
  contrast: 1.05,
  brightness: 1.0,
};

export const VISUAL_PRESETS: VisualConfig[] = [
  DEFAULT_VISUAL_CONFIG,
  {
    ...DEFAULT_VISUAL_CONFIG,
    presetName: 'Eclipse Carmesim',
    bgTop: '#140409',
    bgBottom: '#2d0a18',
    groundColor: '#1e0911',
    groundAccent: '#e11d48',
    platformColor: '#3b1020',
    playerColor: '#fbbf24',
    playerAccent: '#f97316',
    playerProjectileColor: '#fde047',
    enemyColor: '#a855f7',
    enemyAccent: '#ec4899',
    enemyProjectileColor: '#ff4d6d',
    soulColor: '#67e8f9',
    vignette: 0.55,
    bloomStrength: 1.05,
    saturation: 1.2,
  },
  {
    ...DEFAULT_VISUAL_CONFIG,
    presetName: 'Arcade CRT',
    bgTop: '#03120e',
    bgBottom: '#07241c',
    groundColor: '#092920',
    groundAccent: '#10b981',
    platformColor: '#114233',
    playerColor: '#34d399',
    playerAccent: '#a7f3d0',
    playerProjectileColor: '#6ee7b7',
    enemyColor: '#fb7185',
    enemyAccent: '#facc15',
    enemyProjectileColor: '#f43f5e',
    soulColor: '#fde047',
    pixelateSize: 3,
    scanlines: 0.45,
    vignette: 0.45,
    bloomStrength: 0.65,
    contrast: 1.15,
  },
  {
    ...DEFAULT_VISUAL_CONFIG,
    presetName: 'Tinta & Abismo',
    bgTop: '#f1f5f9',
    bgBottom: '#cbd5e1',
    ambientParticles: 0.25,
    groundColor: '#1e293b',
    groundAccent: '#0f172a',
    platformColor: '#334155',
    playerColor: '#0f172a',
    playerAccent: '#2563eb',
    playerProjectileColor: '#2563eb',
    enemyColor: '#991b1b',
    enemyAccent: '#dc2626',
    enemyProjectileColor: '#dc2626',
    soulColor: '#059669',
    outlineEnabled: true,
    outlineColor: '#0f172a',
    bloomStrength: 0.1,
    vignette: 0.15,
    saturation: 0.95,
  },
];

const VISUAL_STORAGE_KEY = 'el_brujo_visual_config_v1';

export function loadVisualConfig(): VisualConfig {
  const saved = storageAdapter.getJSON<Partial<VisualConfig>>(VISUAL_STORAGE_KEY, DEFAULT_VISUAL_CONFIG);
  return { ...DEFAULT_VISUAL_CONFIG, ...saved };
}

export function saveVisualConfig(config: VisualConfig): void {
  storageAdapter.setJSON(VISUAL_STORAGE_KEY, config);
}
