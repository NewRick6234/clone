import { HatModifier, MetaSaveData, MetaUpgradeDef, PlayerStats } from '../../core/types';
import { storageAdapter } from '../../platform/StorageAdapter';

const SAVE_KEY = 'el_brujo_meta_save_v1';

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Sangue Antigo',
    description: '+20 de Vida Máxima inicial por nível.',
    maxLevel: 8,
    baseCost: 15,
    costStep: 15,
  },
  {
    id: 'arcana',
    name: 'Maestria Arcana',
    description: '+12% de dano inicial por nível.',
    maxLevel: 8,
    baseCost: 20,
    costStep: 20,
  },
  {
    id: 'swiftness',
    name: 'Passos Sombrios',
    description: '+8% de velocidade e cadência inicial por nível.',
    maxLevel: 6,
    baseCost: 18,
    costStep: 18,
  },
  {
    id: 'wings',
    name: 'Asas do Brujo',
    description: '+1 salto no ar inicial por nível.',
    maxLevel: 4,
    baseCost: 30,
    costStep: 35,
  },
  {
    id: 'greed',
    name: 'Coletor de Almas',
    description: '+25% de alcance do imã e +15% de almas por nível.',
    maxLevel: 6,
    baseCost: 20,
    costStep: 20,
  },
  {
    id: 'rerolls',
    name: 'Dados do Destino',
    description: '+1 Reroll extra por run por nível.',
    maxLevel: 5,
    baseCost: 25,
    costStep: 30,
  },
];

export const HATS: HatModifier[] = [
  {
    id: 'classic',
    name: 'Chapéu do Brujo',
    description: 'Equilibrado. Sem modificadores especiais.',
    cost: 0,
    spawnMultiplier: 1,
    soulMultiplier: 1,
  },
  {
    id: 'challenger',
    name: 'Coroa do Desafiante',
    description: '2x mais inimigos na arena, mas rende 2x mais Almas!',
    cost: 40,
    spawnMultiplier: 2,
    soulMultiplier: 2,
  },
  {
    id: 'twin_cast',
    name: 'Mitra Gêmea',
    description: 'Começa com +1 projétil por disparo, mas -15% de vida máxima.',
    cost: 65,
    spawnMultiplier: 1.15,
    soulMultiplier: 1.15,
    applyStart: (stats: PlayerStats) => {
      stats.projectileCount += 1;
      stats.spreadDeg = Math.max(stats.spreadDeg, 9);
      stats.maxHp = Math.max(40, Math.round(stats.maxHp * 0.85));
    },
  },
  {
    id: 'storm_crown',
    name: 'Elmo da Tempestade',
    description: 'Começa com Relâmpago em Cadeia (1 salto) e +20% velocidade de tiro.',
    cost: 90,
    spawnMultiplier: 1.25,
    soulMultiplier: 1.25,
    applyStart: (stats: PlayerStats) => {
      stats.chainLightning += 1;
      stats.fireRate *= 1.2;
    },
  },
];

export function getDefaultMetaSave(): MetaSaveData {
  return {
    souls: 0,
    highWave: 0,
    highScore: 0,
    unlockedHats: ['classic'],
    equippedHat: 'classic',
    levels: {
      vitality: 0,
      arcana: 0,
      swiftness: 0,
      wings: 0,
      greed: 0,
      rerolls: 0,
    },
  };
}

export function loadMetaSave(): MetaSaveData {
  const def = getDefaultMetaSave();
  const saved = storageAdapter.getJSON<Partial<MetaSaveData>>(SAVE_KEY, def);
  return {
    ...def,
    ...saved,
    levels: { ...def.levels, ...(saved.levels ?? {}) },
    unlockedHats: saved.unlockedHats?.length ? saved.unlockedHats : ['classic'],
  };
}

export function persistMetaSave(save: MetaSaveData): void {
  storageAdapter.setJSON(SAVE_KEY, save);
}

export function getUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}
