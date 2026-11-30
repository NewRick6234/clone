import { clamp, distSq, normalizeAngle, randomRange } from '../../core/MathUtil';
import { SpatialGrid } from '../../core/SpatialGrid';
import {
  CardDefinition,
  DamageNumber,
  EnemyKind,
  EnemyState,
  ExplosionEffect,
  GameEvent,
  GamePhase,
  LightningArc,
  MetaSaveData,
  PickupState,
  PlatformRect,
  PlayerState,
  PlayerStats,
  ProjectileState,
  Vec2,
} from '../../core/types';
import { HATS } from '../meta/metaData';
import { rollDraftCards } from '../upgrades/cards';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const GROUND_Y = 656;
export const CEILING_Y = 24;
export const GRAVITY = 1350;

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  shoot: boolean;
  autoFire: boolean;
  mouseX: number;
  mouseY: number;
}

export class GameWorld {
  phase: GamePhase = 'menu';
  time = 0;
  wave = 1;
  waveTimer = 0;
  waveDuration = 22;
  waveEnemiesToSpawn = 0;
  spawnCooldown = 0;
  score = 0;
  kills = 0;
  runSouls = 0;
  rerollsLeft = 1;

  stats: PlayerStats;
  player: PlayerState;
  ownedCards: Record<string, number> = {};
  draftOptions: CardDefinition[] = [];

  platforms: PlatformRect[] = [
    { x: 180, y: 500, w: 220, h: 16 },
    { x: 880, y: 500, w: 220, h: 16 },
    { x: 520, y: 370, w: 240, h: 16 },
  ];

  enemies: EnemyState[] = [];
  projectiles: ProjectileState[] = [];
  pickups: PickupState[] = [];
  lightningArcs: LightningArc[] = [];
  explosions: ExplosionEffect[] = [];
  damageNumbers: DamageNumber[] = [];
  events: GameEvent[] = [];

  private nextId = 1;
  private enemyGrid = new SpatialGrid<EnemyState>(80);
  private queryBuf: EnemyState[] = [];
  private plagueTimer = 0;
  private orbitalHitTimers = new Map<number, number>();
  private spawnMultiplier = 1;
  private soulMultiplier = 1;
  private metaGreedBonus = 1;

  constructor() {
    this.stats = this.createBaseStats();
    this.player = this.createInitialPlayer(this.stats);
  }

  private createBaseStats(): PlayerStats {
    return {
      maxHp: 100,
      damage: 18,
      fireRate: 2.3,
      projectileSpeed: 760,
      projectileCount: 1,
      spreadDeg: 4,
      pierce: 0,
      bounce: 0,
      homing: 0,
      critChance: 0.08,
      critMultiplier: 1.8,
      projectileSize: 7,
      moveSpeed: 320,
      jumpForce: 540,
      maxAirJumps: 2,
      magnetRange: 135,
      chainLightning: 0,
      splitCount: 0,
      orbitalCount: 0,
      deathExplosion: 0,
      plaguePercent: 0,
      vampirismChance: 0,
      berserkFactor: 0,
    };
  }

  private createInitialPlayer(stats: PlayerStats): PlayerState {
    return {
      x: ARENA_WIDTH / 2,
      y: GROUND_Y - 22,
      vx: 0,
      vy: 0,
      radius: 18,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      airJumpsLeft: stats.maxAirJumps,
      grounded: true,
      aimAngle: 0,
      fireCooldown: 0,
      invulnTimer: 0,
      wingFlapTimer: 0,
      facing: 1,
    };
  }

  startNewRun(meta: MetaSaveData): void {
    this.time = 0;
    this.wave = 1;
    this.score = 0;
    this.kills = 0;
    this.runSouls = 0;
    this.ownedCards = {};
    this.draftOptions = [];
    this.plagueTimer = 0;
    this.orbitalHitTimers.clear();

    for (const e of this.enemies) e.active = false;
    for (const p of this.projectiles) p.active = false;
    for (const pk of this.pickups) pk.active = false;
    this.lightningArcs.length = 0;
    this.explosions.length = 0;
    this.damageNumbers.length = 0;
    this.events.length = 0;

    const stats = this.createBaseStats();
    stats.maxHp += meta.levels.vitality * 20;
    stats.damage *= 1 + meta.levels.arcana * 0.12;
    stats.moveSpeed *= 1 + meta.levels.swiftness * 0.08;
    stats.fireRate *= 1 + meta.levels.swiftness * 0.08;
    stats.maxAirJumps += meta.levels.wings;
    stats.magnetRange *= 1 + meta.levels.greed * 0.25;
    this.metaGreedBonus = 1 + meta.levels.greed * 0.15;
    this.rerollsLeft = 1 + meta.levels.rerolls;

    const hat = HATS.find((h) => h.id === meta.equippedHat) ?? HATS[0];
    this.spawnMultiplier = hat.spawnMultiplier;
    this.soulMultiplier = hat.soulMultiplier;
    hat.applyStart?.(stats);

    this.stats = stats;
    this.player = this.createInitialPlayer(stats);
    this.phase = 'playing';
    this.beginWave(1);
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.waveTimer = 0;
    this.waveDuration = Math.min(36, 18 + waveNum * 1.4);
    const baseCount = Math.round((4 + waveNum * 2.5) * this.spawnMultiplier);
    this.waveEnemiesToSpawn = baseCount;
    this.spawnCooldown = 0.65;

    const hasBoss = waveNum % 5 === 0;
    if (hasBoss) {
      this.spawnEnemy('boss');
    }
    this.events.push({ type: 'waveStart', wave: waveNum, hasBoss });
  }

  selectDraftCard(index: number): boolean {
    if (this.phase !== 'draft') return false;
    const card = this.draftOptions[index];
    if (!card) return false;
    card.apply(this.stats, this.player);
    this.stats.fireRate *= 1.07;
    this.ownedCards[card.id] = (this.ownedCards[card.id] ?? 0) + 1;
    this.draftOptions = [];
    this.phase = 'playing';
    this.beginWave(this.wave + 1);
    return true;
  }

  rerollDraft(): boolean {
    if (this.phase !== 'draft' || this.rerollsLeft <= 0) return false;
    this.rerollsLeft -= 1;
    this.draftOptions = rollDraftCards(3, this.ownedCards);
    return true;
  }

  getOrbitalPositions(): Vec2[] {
    const count = this.stats.orbitalCount;
    if (count <= 0) return [];
    const out: Vec2[] = [];
    const orbitRadius = 56;
    const baseAngle = this.time * 3.1;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i * Math.PI * 2) / count;
      out.push({
        x: this.player.x + Math.cos(a) * orbitRadius,
        y: this.player.y + Math.sin(a) * orbitRadius,
      });
    }
    return out;
  }

  step(dt: number, input: InputState): void {
    this.events.length = 0;
    if (this.phase !== 'playing') return;

    this.time += dt;
    this.waveTimer += dt;

    this.updatePlayer(dt, input);
    this.updateSpawning(dt);
    this.rebuildEnemyGrid();
    this.updatePlague(dt);
    this.updateOrbitals(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateVfx(dt);
    this.checkWaveCompletion();
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = moveDir * this.stats.moveSpeed;

    if (input.jumpPressed) {
      if (p.grounded) {
        p.vy = -this.stats.jumpForce;
        p.grounded = false;
        p.wingFlapTimer = 0.22;
        this.events.push({ type: 'jump', x: p.x, y: p.y, air: false });
      } else if (p.airJumpsLeft > 0) {
        p.vy = -this.stats.jumpForce * 0.9;
        p.airJumpsLeft -= 1;
        p.wingFlapTimer = 0.26;
        this.events.push({ type: 'jump', x: p.x, y: p.y, air: true });
      }
    }

    // Smooth gliding while holding jump/up in the air
    const gravityScale = !p.grounded && input.up && p.vy > 0 ? 0.38 : 1;
    p.vy += GRAVITY * gravityScale * dt;
    p.vy = Math.min(p.vy, 780);

    const prevBottom = p.y + p.radius;
    p.x = clamp(p.x + p.vx * dt, p.radius + 8, ARENA_WIDTH - p.radius - 8);
    p.y += p.vy * dt;

    p.grounded = false;
    if (p.y - p.radius < CEILING_Y) {
      p.y = CEILING_Y + p.radius;
      p.vy = Math.max(0, p.vy);
    }

    // Platforms (one-way unless holding down)
    if (!input.down && p.vy >= 0) {
      for (const plat of this.platforms) {
        if (
          p.x >= plat.x - p.radius * 0.6 &&
          p.x <= plat.x + plat.w + p.radius * 0.6 &&
          prevBottom <= plat.y + 4 &&
          p.y + p.radius >= plat.y
        ) {
          p.y = plat.y - p.radius;
          p.vy = 0;
          p.grounded = true;
          p.airJumpsLeft = this.stats.maxAirJumps;
          break;
        }
      }
    }

    // Solid ground
    if (p.y + p.radius >= GROUND_Y) {
      p.y = GROUND_Y - p.radius;
      p.vy = 0;
      p.grounded = true;
      p.airJumpsLeft = this.stats.maxAirJumps;
    }

    p.aimAngle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.wingFlapTimer > 0) p.wingFlapTimer = Math.max(0, p.wingFlapTimer - dt);

    // Firing
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    const wantShoot = input.shoot || input.autoFire;
    if (wantShoot && p.fireCooldown <= 0) {
      const missingRatio = clamp(1 - p.hp / p.maxHp, 0, 1);
      const effectiveRate = this.stats.fireRate * (1 + missingRatio * this.stats.berserkFactor);
      p.fireCooldown = 1 / Math.max(0.5, effectiveRate);
      this.firePlayerVolley();
    }
  }

  private firePlayerVolley(): void {
    const p = this.player;
    const count = this.stats.projectileCount;
    const totalSpread = ((this.stats.spreadDeg * Math.PI) / 180) * (count > 1 ? 1 : 0.35);
    const muzzleX = p.x + Math.cos(p.aimAngle) * 24;
    const muzzleY = p.y + Math.sin(p.aimAngle) * 24;

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      const jitter = (Math.random() - 0.5) * 0.04;
      const angle = p.aimAngle + t * totalSpread + jitter;
      const isCrit = Math.random() < this.stats.critChance;
      const dmg = this.stats.damage * (isCrit ? this.stats.critMultiplier : 1);

      this.spawnProjectile({
        fromPlayer: true,
        isSplit: false,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * this.stats.projectileSpeed,
        vy: Math.sin(angle) * this.stats.projectileSpeed,
        radius: this.stats.projectileSize,
        damage: dmg,
        isCrit,
        pierceLeft: this.stats.pierce,
        bounceLeft: this.stats.bounce,
        homing: this.stats.homing,
        maxLife: 2.8,
      });
    }

    this.events.push({ type: 'shoot', x: muzzleX, y: muzzleY, angle: p.aimAngle, count });
  }

  private updateSpawning(dt: number): void {
    if (this.waveEnemiesToSpawn <= 0) return;
    this.spawnCooldown -= dt;
    if (this.spawnCooldown > 0) return;

    const batch = this.wave >= 7 ? 2 : 1;
    for (let i = 0; i < batch && this.waveEnemiesToSpawn > 0; i++) {
      const kind = this.pickEnemyKindForWave();
      this.spawnEnemy(kind);
      this.waveEnemiesToSpawn -= 1;
    }

    const baseInterval = Math.max(0.26, (1.65 - (this.wave - 1) * 0.085) / this.spawnMultiplier);
    this.spawnCooldown = randomRange(baseInterval * 0.75, baseInterval * 1.25);
  }

  private pickEnemyKindForWave(): EnemyKind {
    const r = Math.random();
    if (this.wave === 1) return 'chaser';
    if (this.wave === 2) return r < 0.75 ? 'chaser' : 'shooter';
    if (this.wave === 3) return r < 0.55 ? 'chaser' : r < 0.85 ? 'shooter' : 'bomber';
    if (this.wave === 4) {
      if (r < 0.45) return 'chaser';
      if (r < 0.73) return 'shooter';
      if (r < 0.88) return 'bomber';
      return 'tank';
    }
    if (r < 0.35) return 'chaser';
    if (r < 0.59) return 'shooter';
    if (r < 0.74) return 'radial';
    if (r < 0.88) return 'bomber';
    return 'tank';
  }

  private spawnEnemy(kind: EnemyKind): void {
    const scale = 1 + (this.wave - 1) * 0.16 + Math.pow(Math.max(0, this.wave - 4), 1.25) * 0.05;

    let radius = 16;
    let hp = 18 * scale;
    let speed = 86 + Math.min(125, (this.wave - 1) * 9);
    let damage = 8 + Math.floor((this.wave - 1) * 1.1);
    let soulValue = 1;

    switch (kind) {
      case 'shooter':
        radius = 18;
        hp = 24 * scale;
        speed = 76 + Math.min(65, (this.wave - 1) * 5);
        soulValue = 2;
        break;
      case 'radial':
        radius = 21;
        hp = 38 * scale;
        speed = 64 + Math.min(40, (this.wave - 1) * 3);
        soulValue = 3;
        break;
      case 'tank':
        radius = 28;
        hp = 78 * scale;
        speed = 52 + Math.min(35, (this.wave - 1) * 2.5);
        damage = 14 + Math.floor((this.wave - 1) * 1.4);
        soulValue = 4;
        break;
      case 'bomber':
        radius = 15;
        hp = 14 * scale;
        speed = 155 + Math.min(115, (this.wave - 1) * 8);
        damage = 12 + Math.floor((this.wave - 1) * 1.1);
        soulValue = 2;
        break;
      case 'boss':
        radius = 44;
        hp = 420 * scale;
        speed = 68;
        damage = 16 + Math.floor((this.wave - 1) * 1.3);
        soulValue = 25;
        break;
    }

    const x = randomRange(64, ARENA_WIDTH - 64);
    const y = -radius - randomRange(10, 36);

    let enemy = this.enemies.find((e) => !e.active);
    if (!enemy) {
      enemy = {
        id: 0,
        active: false,
        kind: 'chaser',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: 10,
        maxHp: 10,
        speed: 100,
        damage: 10,
        soulValue: 1,
        shootTimer: 1,
        phaseTimer: 0,
        hitFlashTimer: 0,
        seed: 0,
      };
      this.enemies.push(enemy);
    }

    enemy.id = this.nextId++;
    enemy.active = true;
    enemy.kind = kind;
    enemy.x = x;
    enemy.y = y;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.radius = radius;
    enemy.hp = hp;
    enemy.maxHp = hp;
    enemy.speed = speed;
    enemy.damage = damage;
    enemy.soulValue = soulValue;
    enemy.shootTimer = randomRange(1.5, 2.7);
    enemy.phaseTimer = 0;
    enemy.hitFlashTimer = 0;
    enemy.seed = Math.random() * 100;
  }

  private rebuildEnemyGrid(): void {
    this.enemyGrid.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.active) this.enemyGrid.insert(e);
    }
  }

  private updatePlague(dt: number): void {
    if (this.stats.plaguePercent <= 0) return;
    this.plagueTimer += dt;
    if (this.plagueTimer < 0.5) return;
    this.plagueTimer -= 0.5;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const dmg = Math.max(1, e.maxHp * this.stats.plaguePercent * 0.5);
      this.damageEnemy(e, dmg, false, false);
    }
  }

  private updateOrbitals(dt: number): void {
    if (this.stats.orbitalCount <= 0) return;
    for (const [id, timer] of this.orbitalHitTimers.entries()) {
      if (timer - dt <= 0) this.orbitalHitTimers.delete(id);
      else this.orbitalHitTimers.set(id, timer - dt);
    }

    const orbitals = this.getOrbitalPositions();
    const orbRadius = 11;

    for (const orb of orbitals) {
      // Destroy enemy projectiles touching orbital
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        if (!pr.active || pr.fromPlayer) continue;
        const r = orbRadius + pr.radius;
        if (distSq(orb.x, orb.y, pr.x, pr.y) <= r * r) {
          pr.active = false;
        }
      }

      // Damage enemies
      const hits = this.enemyGrid.query(orb.x, orb.y, orbRadius + 48, this.queryBuf);
      for (let i = 0; i < hits.length; i++) {
        const e = hits[i];
        if (!e.active || this.orbitalHitTimers.has(e.id)) continue;
        const r = orbRadius + e.radius;
        if (distSq(orb.x, orb.y, e.x, e.y) <= r * r) {
          this.orbitalHitTimers.set(e.id, 0.28);
          this.damageEnemy(e, this.stats.damage * 0.9, false, true);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.phaseTimer += dt;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      if (e.kind === 'chaser' || e.kind === 'tank' || e.kind === 'bomber') {
        const wobble = Math.sin(this.time * 4 + e.seed) * 0.25;
        e.vx = (nx - ny * wobble) * e.speed;
        e.vy = (ny + nx * wobble) * e.speed;
      } else if (e.kind === 'shooter' || e.kind === 'radial') {
        const desiredDist = e.kind === 'shooter' ? 270 : 230;
        const radialPush = dist > desiredDist + 40 ? 1 : dist < desiredDist - 40 ? -0.7 : 0;
        const strafe = Math.sin(this.time * 1.8 + e.seed);
        e.vx = (nx * radialPush - ny * strafe * 0.75) * e.speed;
        e.vy = (ny * radialPush + nx * strafe * 0.75) * e.speed;

        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.y > CEILING_Y + e.radius + 10) {
          if (e.kind === 'shooter') {
            e.shootTimer = Math.max(1.2, 2.7 - (this.wave - 1) * 0.06);
            const aim = Math.atan2(dy, dx);
            const shotSpeed = 205 + Math.min(135, (this.wave - 1) * 10);
            this.spawnProjectile({
              fromPlayer: false,
              isSplit: false,
              x: e.x,
              y: e.y,
              vx: Math.cos(aim) * shotSpeed,
              vy: Math.sin(aim) * shotSpeed,
              radius: 7,
              damage: e.damage,
              isCrit: false,
              pierceLeft: 0,
              bounceLeft: 0,
              homing: 0,
              maxLife: 4.8,
            });
          } else {
            e.shootTimer = Math.max(1.8, 3.2 - (this.wave - 1) * 0.06);
            const ringCount = 8;
            const offset = e.phaseTimer;
            const shotSpeed = 185 + Math.min(90, (this.wave - 1) * 7);
            for (let k = 0; k < ringCount; k++) {
              const a = offset + (k * Math.PI * 2) / ringCount;
              this.spawnProjectile({
                fromPlayer: false,
                isSplit: false,
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * shotSpeed,
                vy: Math.sin(a) * shotSpeed,
                radius: 6,
                damage: e.damage,
                isCrit: false,
                pierceLeft: 0,
                bounceLeft: 0,
                homing: 0,
                maxLife: 4.8,
              });
            }
          }
        }
      } else if (e.kind === 'boss') {
        const targetX = clamp(p.x + Math.cos(this.time * 0.8) * 180, 120, ARENA_WIDTH - 120);
        const targetY = clamp(180 + Math.sin(this.time * 1.4) * 90, 90, 340);
        const bdx = targetX - e.x;
        const bdy = targetY - e.y;
        const bdist = Math.hypot(bdx, bdy) || 1;
        e.vx = (bdx / bdist) * Math.min(e.speed, bdist * 2);
        e.vy = (bdy / bdist) * Math.min(e.speed, bdist * 2);

        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.y > CEILING_Y + e.radius + 10) {
          e.shootTimer = 1.35;
          const pattern = Math.floor(e.phaseTimer / 3) % 2;
          if (pattern === 0) {
            const count = 12;
            const base = e.phaseTimer * 1.3;
            for (let k = 0; k < count; k++) {
              const a = base + (k * Math.PI * 2) / count;
              this.spawnProjectile({
                fromPlayer: false,
                isSplit: false,
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 215,
                vy: Math.sin(a) * 215,
                radius: 8,
                damage: e.damage,
                isCrit: false,
                pierceLeft: 0,
                bounceLeft: 0,
                homing: 0,
                maxLife: 5,
              });
            }
          } else {
            const aim = Math.atan2(dy, dx);
            for (let s = -2; s <= 2; s++) {
              const a = aim + s * 0.16;
              this.spawnProjectile({
                fromPlayer: false,
                isSplit: false,
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 275,
                vy: Math.sin(a) * 275,
                radius: 8,
                damage: e.damage,
                isCrit: false,
                pierceLeft: 0,
                bounceLeft: 0,
                homing: 0,
                maxLife: 4.5,
              });
            }
          }
        }
      }

      e.x = clamp(e.x + e.vx * dt, e.radius + 8, ARENA_WIDTH - e.radius - 8);
      e.y += e.vy * dt;

      if (e.y >= CEILING_Y + e.radius) {
        e.y = clamp(e.y, CEILING_Y + e.radius, GROUND_Y - e.radius);
      }

      // Bomber proximity detonation
      if (e.kind === 'bomber' && dist < e.radius + p.radius + 14) {
        this.hurtPlayer(e.damage);
        this.explosions.push({ x: e.x, y: e.y, radius: 64, color: '#fb7185', life: 0.28, maxLife: 0.28 });
        this.events.push({ type: 'explosion', x: e.x, y: e.y, radius: 64 });
        e.active = false;
        continue;
      }

      // Contact damage
      const contactR = e.radius + p.radius - 3;
      if (distSq(e.x, e.y, p.x, p.y) <= contactR * contactR) {
        this.hurtPlayer(e.damage);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;

    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) continue;

      pr.prevX = pr.x;
      pr.prevY = pr.y;
      pr.life += dt;
      if (pr.life >= pr.maxLife) {
        pr.active = false;
        continue;
      }

      // Homing steering for player projectiles
      if (pr.fromPlayer && pr.homing > 0) {
        const target = this.findNearestEnemy(pr.x, pr.y, 420, pr.hitIds);
        if (target) {
          const speed = Math.hypot(pr.vx, pr.vy) || 1;
          const curAngle = Math.atan2(pr.vy, pr.vx);
          const wantAngle = Math.atan2(target.y - pr.y, target.x - pr.x);
          const diff = normalizeAngle(wantAngle - curAngle);
          const maxTurn = pr.homing * dt;
          const nextAngle = curAngle + clamp(diff, -maxTurn, maxTurn);
          pr.vx = Math.cos(nextAngle) * speed;
          pr.vy = Math.sin(nextAngle) * speed;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Arena bounds / bounce
      let bounced = false;
      if (pr.x - pr.radius < 0 || pr.x + pr.radius > ARENA_WIDTH) {
        if (pr.bounceLeft > 0) {
          pr.vx = -pr.vx;
          pr.x = clamp(pr.x, pr.radius, ARENA_WIDTH - pr.radius);
          pr.bounceLeft -= 1;
          bounced = true;
        } else {
          pr.active = false;
          continue;
        }
      }
      if (pr.y - pr.radius < CEILING_Y || pr.y + pr.radius > GROUND_Y) {
        if (pr.bounceLeft > 0) {
          pr.vy = -pr.vy;
          pr.y = clamp(pr.y, CEILING_Y + pr.radius, GROUND_Y - pr.radius);
          pr.bounceLeft -= 1;
          bounced = true;
        } else {
          pr.active = false;
          continue;
        }
      }
      if (bounced) {
        pr.hitIds.clear();
      }

      if (pr.fromPlayer) {
        const candidates = this.enemyGrid.query(pr.x, pr.y, pr.radius + 50, this.queryBuf);
        for (let c = 0; c < candidates.length; c++) {
          const enemy = candidates[c];
          if (!enemy.active || pr.hitIds.has(enemy.id)) continue;
          const hitR = pr.radius + enemy.radius;
          if (distSq(pr.x, pr.y, enemy.x, enemy.y) <= hitR * hitR) {
            pr.hitIds.add(enemy.id);
            this.damageEnemy(enemy, pr.damage, pr.isCrit, true);

            if (this.stats.chainLightning > 0 && !pr.isSplit) {
              this.triggerChainLightning(enemy, pr.damage * 0.65, this.stats.chainLightning);
            }
            if (this.stats.splitCount > 0 && !pr.isSplit) {
              this.triggerSplit(pr, this.stats.splitCount);
            }

            if (pr.pierceLeft > 0) {
              pr.pierceLeft -= 1;
            } else {
              pr.active = false;
              break;
            }
          }
        }
      } else {
        const hitR = pr.radius + p.radius - 2;
        if (distSq(pr.x, pr.y, p.x, p.y) <= hitR * hitR) {
          pr.active = false;
          this.hurtPlayer(pr.damage);
        }
      }
    }
  }

  private triggerChainLightning(source: EnemyState, dmg: number, jumps: number): void {
    const visited = new Set<number>([source.id]);
    let currX = source.x;
    let currY = source.y;
    const points: Vec2[] = [{ x: currX, y: currY }];

    for (let j = 0; j < jumps; j++) {
      const next = this.findNearestEnemy(currX, currY, 240, visited);
      if (!next) break;
      visited.add(next.id);
      const midX = (currX + next.x) * 0.5 + randomRange(-16, 16);
      const midY = (currY + next.y) * 0.5 + randomRange(-16, 16);
      points.push({ x: midX, y: midY }, { x: next.x, y: next.y });
      this.damageEnemy(next, dmg, false, false);
      currX = next.x;
      currY = next.y;
    }

    if (points.length > 1) {
      this.lightningArcs.push({ points, life: 0.14, maxLife: 0.14 });
    }
  }

  private triggerSplit(parent: ProjectileState, count: number): void {
    const baseAngle = Math.atan2(parent.vy, parent.vx);
    const speed = Math.hypot(parent.vx, parent.vy) * 0.85;
    for (let i = 0; i < count; i++) {
      const offset = ((i + 1) / (count + 1) - 0.5) * 1.4 + (Math.random() - 0.5) * 0.25;
      const a = baseAngle + Math.PI + offset;
      this.spawnProjectile({
        fromPlayer: true,
        isSplit: true,
        x: parent.x,
        y: parent.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: Math.max(4, parent.radius * 0.65),
        damage: parent.damage * 0.48,
        isCrit: false,
        pierceLeft: 0,
        bounceLeft: 0,
        homing: this.stats.homing * 0.5,
        maxLife: 0.75,
      });
    }
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    exclude?: Set<number>
  ): EnemyState | null {
    let best: EnemyState | null = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active || exclude?.has(e.id)) continue;
      const d2 = distSq(x, y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private damageEnemy(e: EnemyState, amount: number, isCrit: boolean, emitEvent: boolean): void {
    if (!e.active) return;
    e.hp -= amount;
    e.hitFlashTimer = 0.08;

    if (this.damageNumbers.length < 180) {
      this.damageNumbers.push({
        x: e.x + randomRange(-10, 10),
        y: e.y - e.radius,
        vy: -48,
        value: Math.max(1, Math.round(amount)),
        crit: isCrit,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    if (emitEvent) {
      this.events.push({ type: 'hit', x: e.x, y: e.y, damage: amount, crit: isCrit });
    }

    if (e.hp <= 0) {
      e.active = false;
      this.kills += 1;
      this.score += e.soulValue * 10 * this.wave;

      const soulCount = Math.max(1, Math.round(e.soulValue * this.soulMultiplier * this.metaGreedBonus));
      this.spawnPickup('soul', e.x, e.y, soulCount);
      if (Math.random() < 0.04) {
        this.spawnPickup('heart', e.x + 12, e.y, 14);
      }

      if (this.stats.vampirismChance > 0 && Math.random() < this.stats.vampirismChance) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
        this.damageNumbers.push({
          x: this.player.x,
          y: this.player.y - 26,
          vy: -40,
          value: 2,
          crit: false,
          isHeal: true,
          life: 0.55,
          maxLife: 0.55,
        });
      }

      if (this.stats.deathExplosion > 0) {
        const rad = this.stats.deathExplosion;
        this.explosions.push({ x: e.x, y: e.y, radius: rad, color: '#fb923c', life: 0.25, maxLife: 0.25 });
        this.events.push({ type: 'explosion', x: e.x, y: e.y, radius: rad });
        const near = this.enemyGrid.query(e.x, e.y, rad, this.queryBuf);
        for (let n = 0; n < near.length; n++) {
          const other = near[n];
          if (other.active && distSq(e.x, e.y, other.x, other.y) <= rad * rad) {
            this.damageEnemy(other, this.stats.damage * 1.15, false, false);
          }
        }
      }

      this.events.push({ type: 'kill', x: e.x, y: e.y, kind: e.kind, souls: soulCount });
    }
  }

  private hurtPlayer(amount: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.phase !== 'playing') return;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.65;
    this.events.push({ type: 'playerHurt', x: p.x, y: p.y, damage: amount });
    if (p.hp <= 0) {
      this.phase = 'gameover';
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnetSq = this.stats.magnetRange * this.stats.magnetRange;

    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (!pk.active) continue;

      pk.life += dt;
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const d2 = dx * dx + dy * dy;

      if (d2 <= magnetSq) {
        const d = Math.sqrt(d2) || 1;
        const pull = 460 + (1 - d / this.stats.magnetRange) * 320;
        pk.vx = (dx / d) * pull;
        pk.vy = (dy / d) * pull;
      } else {
        pk.vy += 420 * dt;
        pk.vx *= 0.94;
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (pk.y > GROUND_Y - 10) {
        pk.y = GROUND_Y - 10;
        pk.vy = 0;
      }

      if (d2 <= (p.radius + 14) * (p.radius + 14)) {
        pk.active = false;
        if (pk.kind === 'soul') {
          this.runSouls += pk.value;
          this.score += pk.value * 5;
        } else {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
          this.damageNumbers.push({
            x: p.x,
            y: p.y - 24,
            vy: -42,
            value: pk.value,
            crit: false,
            isHeal: true,
            life: 0.6,
            maxLife: 0.6,
          });
        }
        this.events.push({ type: 'pickup', x: pk.x, y: pk.y, kind: pk.kind });
      }
    }
  }

  private updateVfx(dt: number): void {
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.y += dn.vy * dt;
      dn.life -= dt;
      if (dn.life <= 0) this.damageNumbers.splice(i, 1);
    }
  }

  private checkWaveCompletion(): void {
    if (this.waveEnemiesToSpawn > 0) return;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].active) return;
    }

    // Collect remaining souls automatically on wave clear
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.active && pk.kind === 'soul') {
        pk.active = false;
        this.runSouls += pk.value;
      }
    }

    this.events.push({ type: 'waveClear', wave: this.wave });
    this.draftOptions = rollDraftCards(3, this.ownedCards);
    this.phase = 'draft';
  }

  private spawnProjectile(cfg: {
    fromPlayer: boolean;
    isSplit: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    isCrit: boolean;
    pierceLeft: number;
    bounceLeft: number;
    homing: number;
    maxLife: number;
  }): void {
    let pr = this.projectiles.find((p) => !p.active);
    if (!pr) {
      pr = {
        id: 0,
        active: false,
        fromPlayer: true,
        isSplit: false,
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        vx: 0,
        vy: 0,
        radius: 6,
        damage: 10,
        isCrit: false,
        pierceLeft: 0,
        bounceLeft: 0,
        homing: 0,
        life: 0,
        maxLife: 2,
        hitIds: new Set(),
      };
      this.projectiles.push(pr);
    }

    pr.id = this.nextId++;
    pr.active = true;
    pr.fromPlayer = cfg.fromPlayer;
    pr.isSplit = cfg.isSplit;
    pr.x = cfg.x;
    pr.y = cfg.y;
    pr.prevX = cfg.x;
    pr.prevY = cfg.y;
    pr.vx = cfg.vx;
    pr.vy = cfg.vy;
    pr.radius = cfg.radius;
    pr.damage = cfg.damage;
    pr.isCrit = cfg.isCrit;
    pr.pierceLeft = cfg.pierceLeft;
    pr.bounceLeft = cfg.bounceLeft;
    pr.homing = cfg.homing;
    pr.life = 0;
    pr.maxLife = cfg.maxLife;
    pr.hitIds.clear();
  }

  private spawnPickup(kind: 'soul' | 'heart', x: number, y: number, value: number): void {
    let pk = this.pickups.find((item) => !item.active);
    if (!pk) {
      pk = { id: 0, active: false, kind: 'soul', x: 0, y: 0, vx: 0, vy: 0, value: 1, life: 0 };
      this.pickups.push(pk);
    }
    pk.id = this.nextId++;
    pk.active = true;
    pk.kind = kind;
    pk.x = x;
    pk.y = y;
    pk.vx = randomRange(-70, 70);
    pk.vy = randomRange(-170, -70);
    pk.value = value;
    pk.life = 0;
  }

  getActiveBoss(): EnemyState | null {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.active && e.kind === 'boss') return e;
    }
    return null;
  }

  getActiveEnemyCount(): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].active) count++;
    }
    return count;
  }
}
