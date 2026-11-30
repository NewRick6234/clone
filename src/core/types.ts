export interface Vec2 {
  x: number;
  y: number;
}

export type GamePhase = 'menu' | 'playing' | 'draft' | 'paused' | 'gameover';

export type EnemyKind = 'chaser' | 'shooter' | 'radial' | 'tank' | 'bomber' | 'boss';

export type VisualSlotId =
  | 'arena.background'
  | 'arena.ground'
  | 'arena.platform'
  | 'player.body'
  | 'player.wings'
  | 'player.staff'
  | 'projectile.player'
  | 'projectile.enemy'
  | 'enemy.chaser'
  | 'enemy.shooter'
  | 'enemy.radial'
  | 'enemy.tank'
  | 'enemy.bomber'
  | 'enemy.boss'
  | 'pickup.soul'
  | 'pickup.heart';

export interface PlayerStats {
  maxHp: number;
  damage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  projectileCount: number;
  spreadDeg: number;
  pierce: number;
  bounce: number;
  homing: number; // turn strength in rad/s
  critChance: number;
  critMultiplier: number;
  projectileSize: number;
  moveSpeed: number;
  jumpForce: number;
  maxAirJumps: number;
  magnetRange: number;
  chainLightning: number; // bounces
  splitCount: number; // sub-projectiles on hit/expire
  orbitalCount: number;
  deathExplosion: number; // radius
  plaguePercent: number; // % max hp/s
  vampirismChance: number;
  berserkFactor: number; // fire rate bonus at low hp
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  airJumpsLeft: number;
  grounded: boolean;
  aimAngle: number;
  fireCooldown: number;
  invulnTimer: number;
  wingFlapTimer: number;
  facing: 1 | -1;
}

export interface EnemyState {
  id: number;
  active: boolean;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  soulValue: number;
  shootTimer: number;
  phaseTimer: number;
  hitFlashTimer: number;
  seed: number;
}

export interface ProjectileState {
  id: number;
  active: boolean;
  fromPlayer: boolean;
  isSplit: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  bounceLeft: number;
  homing: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
}

export interface PickupState {
  id: number;
  active: boolean;
  kind: 'soul' | 'heart';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
}

export interface LightningArc {
  points: Vec2[];
  life: number;
  maxLife: number;
}

export interface ExplosionEffect {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  vy: number;
  value: number;
  crit: boolean;
  isHeal?: boolean;
  life: number;
  maxLife: number;
}

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CardDefinition {
  id: string;
  name: string;
  description: string;
  rarity: CardRarity;
  tag: string;
  accent: string;
  maxStacks?: number;
  apply: (stats: PlayerStats, player: PlayerState) => void;
}

export interface HatModifier {
  id: string;
  name: string;
  description: string;
  cost: number;
  spawnMultiplier: number;
  soulMultiplier: number;
  applyStart?: (stats: PlayerStats) => void;
}

export interface MetaUpgradeDef {
  id: keyof MetaLevels;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface MetaLevels {
  vitality: number;
  arcana: number;
  swiftness: number;
  wings: number;
  greed: number;
  rerolls: number;
}

export interface MetaSaveData {
  souls: number;
  highWave: number;
  highScore: number;
  unlockedHats: string[];
  equippedHat: string;
  levels: MetaLevels;
}

export type GameEvent =
  | { type: 'shoot'; x: number; y: number; angle: number; count: number }
  | { type: 'hit'; x: number; y: number; damage: number; crit: boolean }
  | { type: 'kill'; x: number; y: number; kind: EnemyKind; souls: number }
  | { type: 'playerHurt'; x: number; y: number; damage: number }
  | { type: 'jump'; x: number; y: number; air: boolean }
  | { type: 'pickup'; x: number; y: number; kind: 'soul' | 'heart' }
  | { type: 'explosion'; x: number; y: number; radius: number }
  | { type: 'waveClear'; wave: number }
  | { type: 'waveStart'; wave: number; hasBoss: boolean };
