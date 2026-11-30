import {
  Application,
  BlurFilter,
  ColorMatrixFilter,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';
import { hexToNumber, randomRange } from '../core/MathUtil';
import { EnemyKind, GameEvent, VisualSlotId } from '../core/types';
import { ARENA_HEIGHT, ARENA_WIDTH, GameWorld, GROUND_Y } from '../game/simulation/GameWorld';
import { AssetRegistry } from './AssetRegistry';
import { VisualConfig } from './VisualConfig';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
}

interface AmbientStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

const ENEMY_SLOT_MAP: Record<EnemyKind, VisualSlotId> = {
  chaser: 'enemy.chaser',
  shooter: 'enemy.shooter',
  radial: 'enemy.radial',
  tank: 'enemy.tank',
  bomber: 'enemy.bomber',
  boss: 'enemy.boss',
};

export class PixiRenderer {
  private app: Application;
  private worldContainer = new Container();
  private bgGraphics = new Graphics();
  private bgSprite = new Sprite();
  private ambientGraphics = new Graphics();
  private arenaGraphics = new Graphics();
  private trailGraphics = new Graphics();
  private glowGraphics = new Graphics();
  private particleGraphics = new Graphics();
  private vfxGraphics = new Graphics();
  private hitboxGraphics = new Graphics();

  private pickupLayer = new Container();
  private enemyLayer = new Container();
  private playerLayer = new Container();
  private projectileLayer = new Container();
  private textLayer = new Container();

  private playerWingsSprite = new Sprite();
  private playerBodySprite = new Sprite();
  private playerStaffSprite = new Sprite();
  private enemySprites: Sprite[] = [];
  private enemyHpBars = new Graphics();
  private projectileSprites: Sprite[] = [];
  private pickupSprites: Sprite[] = [];
  private damageTexts: Text[] = [];

  private colorFilter = new ColorMatrixFilter();
  private bloomFilter = new BlurFilter({ strength: 8, quality: 2 });

  private sparks: SparkParticle[] = [];
  private stars: AmbientStar[] = [];
  private shakeTime = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private lastPixelate = 1;
  private destroyed = false;

  private dmgStyleNormal = new TextStyle({
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 15,
    fontWeight: '700',
    fill: '#ffffff',
    stroke: { color: '#09091a', width: 3 },
  });

  private dmgStyleCrit = new TextStyle({
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 20,
    fontWeight: '900',
    fill: '#fde047',
    stroke: { color: '#450a0a', width: 4 },
  });

  private dmgStyleHeal = new TextStyle({
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 16,
    fontWeight: '800',
    fill: '#4ade80',
    stroke: { color: '#052e16', width: 3 },
  });

  constructor(
    private hostElement: HTMLElement,
    private assets: AssetRegistry
  ) {
    this.app = new Application();
    for (let i = 0; i < 65; i++) {
      this.stars.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * GROUND_Y,
        vx: randomRange(-12, 12),
        vy: randomRange(-18, -4),
        size: randomRange(1.2, 2.8),
        alpha: randomRange(0.2, 0.8),
      });
    }
  }

  async init(config: VisualConfig): Promise<void> {
    await this.app.init({
      width: ARENA_WIDTH,
      height: ARENA_HEIGHT,
      backgroundAlpha: 0,
      antialias: config.pixelateSize <= 1,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: false,
    });

    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }

    const canvas = this.app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.hostElement.innerHTML = '';
    this.hostElement.appendChild(canvas);

    this.playerWingsSprite.anchor.set(0.5);
    this.playerBodySprite.anchor.set(0.5);
    this.playerStaffSprite.anchor.set(0.25, 0.5);
    this.playerLayer.addChild(this.playerWingsSprite, this.playerBodySprite, this.playerStaffSprite);

    this.bgSprite.anchor.set(0.5);
    this.bgSprite.position.set(ARENA_WIDTH / 2, ARENA_HEIGHT / 2);

    this.glowGraphics.blendMode = 'add';
    this.glowGraphics.filters = [this.bloomFilter];

    this.worldContainer.addChild(
      this.bgGraphics,
      this.bgSprite,
      this.ambientGraphics,
      this.arenaGraphics,
      this.glowGraphics,
      this.trailGraphics,
      this.pickupLayer,
      this.enemyLayer,
      this.enemyHpBars,
      this.playerLayer,
      this.projectileLayer,
      this.particleGraphics,
      this.vfxGraphics,
      this.textLayer,
      this.hitboxGraphics
    );

    this.worldContainer.filters = [this.colorFilter];
    this.app.stage.addChild(this.worldContainer);
    this.applyVisualConfig(config);
  }

  destroy(): void {
    this.destroyed = true;
    try {
      this.app.destroy(true);
    } catch {
      // Safe destroy
    }
  }

  applyVisualConfig(config: VisualConfig): void {
    this.colorFilter.reset();
    this.colorFilter.brightness(config.brightness, true);
    this.colorFilter.contrast(config.contrast - 1, true);
    this.colorFilter.saturate(config.saturation - 1, true);

    this.bloomFilter.strength = Math.max(0.5, config.bloomStrength * 10);
    this.glowGraphics.visible = config.bloomStrength > 0.03;
    this.glowGraphics.alpha = Math.min(1, config.bloomStrength * 0.75);

    const pix = Math.max(1, Math.round(config.pixelateSize));
    if (pix !== this.lastPixelate && this.app.renderer) {
      this.lastPixelate = pix;
      const res = pix > 1 ? 1 / pix : Math.min(window.devicePixelRatio || 1, 2);
      this.app.renderer.resize(ARENA_WIDTH, ARENA_HEIGHT, res);
      this.app.canvas.style.imageRendering = pix > 1 ? 'pixelated' : 'auto';
    }
  }

  consumeHitstop(dt: number): number {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return 0;
    }
    return dt;
  }

  processEvents(events: GameEvent[], config: VisualConfig): void {
    const density = config.particleDensity;
    for (const ev of events) {
      switch (ev.type) {
        case 'shoot':
          this.spawnSparks(ev.x, ev.y, hexToNumber(config.playerProjectileColor), Math.round(2 * density), 110);
          break;
        case 'hit':
          this.spawnSparks(
            ev.x,
            ev.y,
            ev.crit ? 0xfde047 : hexToNumber(config.enemyAccent),
            Math.round((ev.crit ? 7 : 3) * density),
            ev.crit ? 210 : 140
          );
          if (ev.crit && config.hitstop > 0) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.025 * config.hitstop);
            this.triggerShake(4 * config.screenShake, 0.1);
          }
          break;
        case 'kill':
          this.spawnSparks(ev.x, ev.y, hexToNumber(config.enemyColor), Math.round(11 * density), 230);
          this.triggerShake(3.2 * config.screenShake, 0.11);
          break;
        case 'playerHurt':
          this.spawnSparks(ev.x, ev.y, 0xff2e63, Math.round(16 * density), 260);
          this.triggerShake(10 * config.screenShake, 0.24);
          if (config.hitstop > 0) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.055 * config.hitstop);
          }
          break;
        case 'explosion':
          this.spawnSparks(ev.x, ev.y, 0xfb923c, Math.round(18 * density), 280);
          this.triggerShake(6.5 * config.screenShake, 0.18);
          break;
        case 'jump':
          this.spawnSparks(ev.x, ev.y + 14, hexToNumber(config.playerAccent), Math.round(4 * density), 95);
          break;
      }
    }
  }

  private triggerShake(intensity: number, duration: number): void {
    if (intensity <= 0.1) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private spawnSparks(x: number, y: number, color: number, count: number, speed: number): void {
    if (count <= 0) return;
    const cap = 360;
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= cap) this.sparks.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = randomRange(speed * 0.35, speed);
      const life = randomRange(0.18, 0.42);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: randomRange(2, 4.8),
        color,
        life,
        maxLife: life,
      });
    }
  }

  render(world: GameWorld, config: VisualConfig, dt: number): void {
    if (this.destroyed || !this.app.renderer) return;

    // Camera Shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const ox = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      const oy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.worldContainer.position.set(ox, oy);
      if (this.shakeTime <= 0) {
        this.shakeIntensity = 0;
        this.worldContainer.position.set(0, 0);
      }
    } else {
      this.worldContainer.position.set(0, 0);
    }

    this.renderBackgroundAndArena(world, config, dt);
    this.renderPickups(world, config);
    this.renderEnemies(world, config);
    this.renderPlayer(world, config);
    this.renderProjectiles(world, config);
    this.renderVfx(world, config, dt);
    this.renderDamageNumbers(world, config);
    this.renderHitboxes(world, config);
  }

  private pickFrame(slotId: VisualSlotId, time: number, seed = 0): { tex: Texture; slot: ReturnType<AssetRegistry['getResolved']> } {
    const slot = this.assets.getResolved(slotId);
    if (!slot || slot.frames.length === 0) {
      return { tex: Texture.EMPTY, slot };
    }
    if (slot.frames.length === 1) {
      return { tex: slot.frames[0], slot };
    }
    const idx = Math.floor((time + seed) * Math.max(1, slot.meta.fps)) % slot.frames.length;
    return { tex: slot.frames[idx], slot };
  }

  private renderBackgroundAndArena(world: GameWorld, config: VisualConfig, dt: number): void {
    const bgTop = hexToNumber(config.bgTop);
    const bgBottom = hexToNumber(config.bgBottom);
    const groundCol = hexToNumber(config.groundColor);
    const groundAcc = hexToNumber(config.groundAccent);
    const platCol = hexToNumber(config.platformColor);

    this.bgGraphics.clear();
    const bands = 12;
    const bandH = ARENA_HEIGHT / bands;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const col = lerpColor(bgTop, bgBottom, t);
      this.bgGraphics.rect(0, i * bandH, ARENA_WIDTH, bandH + 1).fill(col);
    }

    const bgAsset = this.pickFrame('arena.background', world.time);
    this.bgSprite.texture = bgAsset.tex;
    if (bgAsset.slot && bgAsset.tex !== Texture.EMPTY) {
      this.bgSprite.visible = true;
      const scaleX = ARENA_WIDTH / Math.max(1, bgAsset.tex.width);
      const scaleY = ARENA_HEIGHT / Math.max(1, bgAsset.tex.height);
      const s = bgAsset.slot.isCustom ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
      this.bgSprite.scale.set(s * bgAsset.slot.meta.scale);
      this.bgSprite.alpha = bgAsset.slot.isCustom ? 0.92 : 0.65;
      this.bgSprite.tint = bgAsset.slot.meta.tintWithTheme ? hexToNumber(config.groundAccent) : 0xffffff;
    } else {
      this.bgSprite.visible = false;
    }

    // Ambient floating dust/stars
    this.ambientGraphics.clear();
    if (config.ambientParticles > 0.02) {
      for (const s of this.stars) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y < 0) s.y = GROUND_Y - 10;
        if (s.x < 0) s.x = ARENA_WIDTH;
        if (s.x > ARENA_WIDTH) s.x = 0;
        this.ambientGraphics
          .circle(s.x, s.y, s.size)
          .fill({ color: 0xffffff, alpha: s.alpha * config.ambientParticles * 0.45 });
      }
    }

    // Ground + Platforms
    this.arenaGraphics.clear();
    this.arenaGraphics.rect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y).fill(groundCol);
    this.arenaGraphics.rect(0, GROUND_Y, ARENA_WIDTH, 4).fill(groundAcc);

    for (const plat of world.platforms) {
      this.arenaGraphics.roundRect(plat.x, plat.y, plat.w, plat.h, 5).fill(platCol);
      this.arenaGraphics.roundRect(plat.x, plat.y, plat.w, 3, 2).fill(groundAcc);
    }
  }

  private renderPlayer(world: GameWorld, config: VisualConfig): void {
    const p = world.player;
    const blink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 24) % 2 === 0;
    this.playerLayer.visible = !blink;
    this.playerLayer.position.set(p.x, p.y);

    // Wings
    const wingsAsset = this.pickFrame('player.wings', world.time);
    this.playerWingsSprite.texture = wingsAsset.tex;
    const wingBaseSize = 52;
    const wingScale =
      (wingBaseSize / Math.max(1, wingsAsset.tex.width)) * (wingsAsset.slot?.meta.scale ?? 1);
    const flap = p.wingFlapTimer > 0 ? 1 + Math.sin(p.wingFlapTimer * 28) * 0.25 : 1 + Math.sin(world.time * 5) * 0.06;
    this.playerWingsSprite.scale.set(wingScale * flap, wingScale / Math.max(0.8, flap * 0.92));
    this.playerWingsSprite.position.set(0, 2);
    this.playerWingsSprite.tint =
      wingsAsset.slot?.meta.tintWithTheme !== false ? hexToNumber(config.playerAccent) : 0xffffff;

    // Body
    const bodyAsset = this.pickFrame('player.body', world.time);
    this.playerBodySprite.texture = bodyAsset.tex;
    const bodySize = 48;
    const bodyScale =
      (bodySize / Math.max(1, bodyAsset.tex.width)) * (bodyAsset.slot?.meta.scale ?? 1);
    const dir = bodyAsset.slot?.meta.flipWithAim ? p.facing : 1;
    this.playerBodySprite.scale.set(bodyScale * dir, bodyScale);
    this.playerBodySprite.rotation = ((bodyAsset.slot?.meta.rotationOffsetDeg ?? 0) * Math.PI) / 180;
    this.playerBodySprite.tint =
      bodyAsset.slot?.meta.tintWithTheme !== false ? hexToNumber(config.playerColor) : 0xffffff;

    // Staff
    const staffAsset = this.pickFrame('player.staff', world.time);
    this.playerStaffSprite.texture = staffAsset.tex;
    const staffSize = 44;
    const staffScale =
      (staffSize / Math.max(1, staffAsset.tex.width)) * (staffAsset.slot?.meta.scale ?? 1);
    this.playerStaffSprite.scale.set(staffScale);
    this.playerStaffSprite.rotation =
      p.aimAngle + ((staffAsset.slot?.meta.rotationOffsetDeg ?? 0) * Math.PI) / 180;
    this.playerStaffSprite.position.set(Math.cos(p.aimAngle) * 6, Math.sin(p.aimAngle) * 6);
    this.playerStaffSprite.tint =
      staffAsset.slot?.meta.tintWithTheme !== false ? hexToNumber(config.playerAccent) : 0xffffff;
  }

  private renderEnemies(world: GameWorld, config: VisualConfig): void {
    this.enemyHpBars.clear();
    const enemyTint = hexToNumber(config.enemyColor);
    const accentTint = hexToNumber(config.enemyAccent);
    const outlineTint = hexToNumber(config.outlineColor);

    let activeIdx = 0;
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      if (!e.active) continue;

      let sp = this.enemySprites[activeIdx];
      if (!sp) {
        sp = new Sprite();
        sp.anchor.set(0.5);
        this.enemySprites.push(sp);
        this.enemyLayer.addChild(sp);
      }
      activeIdx++;

      const slotId = ENEMY_SLOT_MAP[e.kind];
      const { tex, slot } = this.pickFrame(slotId, world.time, e.seed);
      sp.visible = true;
      sp.texture = tex;
      sp.position.set(e.x, e.y);

      const desiredW = e.radius * 2.45 * (slot?.meta.scale ?? 1);
      const s = desiredW / Math.max(1, tex.width);
      const dir = slot?.meta.flipWithAim ? (world.player.x >= e.x ? 1 : -1) : 1;
      sp.scale.set(s * dir, s);
      sp.rotation = ((slot?.meta.rotationOffsetDeg ?? 0) * Math.PI) / 180;

      if (e.hitFlashTimer > 0) {
        sp.tint = 0xffffff;
      } else if (slot?.meta.tintWithTheme !== false) {
        sp.tint = e.kind === 'shooter' || e.kind === 'bomber' ? accentTint : enemyTint;
      } else {
        sp.tint = 0xffffff;
      }

      if (config.outlineEnabled) {
        this.enemyHpBars
          .circle(e.x, e.y, e.radius + 2)
          .stroke({ color: outlineTint, width: 1.5, alpha: 0.35 });
      }

      // HP bar if damaged
      if (e.hp < e.maxHp && e.kind !== 'boss') {
        const bw = e.radius * 2;
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 10;
        const ratio = Math.max(0, e.hp / e.maxHp);
        this.enemyHpBars.rect(bx, by, bw, 4).fill({ color: 0x09091a, alpha: 0.8 });
        this.enemyHpBars.rect(bx, by, bw * ratio, 4).fill(enemyTint);
      }
    }

    for (let i = activeIdx; i < this.enemySprites.length; i++) {
      this.enemySprites[i].visible = false;
    }
  }

  private renderProjectiles(world: GameWorld, config: VisualConfig): void {
    this.trailGraphics.clear();
    this.glowGraphics.clear();

    const pColor = hexToNumber(config.playerProjectileColor);
    const eColor = hexToNumber(config.enemyProjectileColor);
    const outlineTint = hexToNumber(config.outlineColor);

    let activeIdx = 0;
    for (let i = 0; i < world.projectiles.length; i++) {
      const pr = world.projectiles[i];
      if (!pr.active) continue;

      let sp = this.projectileSprites[activeIdx];
      if (!sp) {
        sp = new Sprite();
        sp.anchor.set(0.5);
        this.projectileSprites.push(sp);
        this.projectileLayer.addChild(sp);
      }
      activeIdx++;

      const slotId: VisualSlotId = pr.fromPlayer ? 'projectile.player' : 'projectile.enemy';
      const { tex, slot } = this.pickFrame(slotId, world.time);
      sp.visible = true;
      sp.texture = tex;
      sp.position.set(pr.x, pr.y);

      const desiredW = pr.radius * 3.1 * (slot?.meta.scale ?? 1);
      const s = desiredW / Math.max(1, tex.width);
      sp.scale.set(s);
      sp.rotation = Math.atan2(pr.vy, pr.vx) + ((slot?.meta.rotationOffsetDeg ?? 0) * Math.PI) / 180;

      const col = pr.fromPlayer ? (pr.isCrit ? 0xfde047 : pColor) : eColor;
      sp.tint = slot?.meta.tintWithTheme !== false ? col : 0xffffff;
      sp.alpha = pr.fromPlayer ? config.playerProjectileOpacity : 1;

      if (config.trailLength > 0.05) {
        const tx = pr.x - pr.vx * 0.032 * config.trailLength;
        const ty = pr.y - pr.vy * 0.032 * config.trailLength;
        this.trailGraphics
          .moveTo(pr.x, pr.y)
          .lineTo(tx, ty)
          .stroke({
            color: col,
            width: Math.max(2, pr.radius * 1.1),
            alpha: (pr.fromPlayer ? config.playerProjectileOpacity : 0.9) * 0.5,
          });
      }

      if (config.bloomStrength > 0.05) {
        this.glowGraphics
          .circle(pr.x, pr.y, pr.radius * 1.9)
          .fill({ color: col, alpha: pr.fromPlayer ? config.playerProjectileOpacity * 0.55 : 0.75 });
      }

      if (!pr.fromPlayer && config.outlineEnabled) {
        this.trailGraphics
          .circle(pr.x, pr.y, pr.radius + 1.5)
          .stroke({ color: outlineTint, width: 1.5, alpha: 0.75 });
      }
    }

    for (let i = activeIdx; i < this.projectileSprites.length; i++) {
      this.projectileSprites[i].visible = false;
    }

    // Orbitals glow
    const orbitals = world.getOrbitalPositions();
    const orbCol = hexToNumber(config.playerAccent);
    for (const orb of orbitals) {
      this.trailGraphics.circle(orb.x, orb.y, 11).fill(orbCol);
      this.trailGraphics.circle(orb.x, orb.y, 6).fill(0xffffff);
      if (config.bloomStrength > 0.05) {
        this.glowGraphics.circle(orb.x, orb.y, 20).fill({ color: orbCol, alpha: 0.7 });
      }
    }
  }

  private renderPickups(world: GameWorld, config: VisualConfig): void {
    const soulColor = hexToNumber(config.soulColor);
    let activeIdx = 0;

    for (let i = 0; i < world.pickups.length; i++) {
      const pk = world.pickups[i];
      if (!pk.active) continue;

      let sp = this.pickupSprites[activeIdx];
      if (!sp) {
        sp = new Sprite();
        sp.anchor.set(0.5);
        this.pickupSprites.push(sp);
        this.pickupLayer.addChild(sp);
      }
      activeIdx++;

      const slotId: VisualSlotId = pk.kind === 'soul' ? 'pickup.soul' : 'pickup.heart';
      const { tex, slot } = this.pickFrame(slotId, world.time);
      sp.visible = true;
      sp.texture = tex;
      const bob = Math.sin(world.time * 6 + pk.id) * 3;
      sp.position.set(pk.x, pk.y + bob);

      const desiredW = 24 * (slot?.meta.scale ?? 1);
      sp.scale.set(desiredW / Math.max(1, tex.width));
      sp.tint = slot?.meta.tintWithTheme !== false && pk.kind === 'soul' ? soulColor : 0xffffff;
    }

    for (let i = activeIdx; i < this.pickupSprites.length; i++) {
      this.pickupSprites[i].visible = false;
    }
  }

  private renderVfx(world: GameWorld, config: VisualConfig, dt: number): void {
    this.particleGraphics.clear();
    this.vfxGraphics.clear();

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.92;
      sp.vy *= 0.92;
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      const alpha = sp.life / sp.maxLife;
      this.particleGraphics.circle(sp.x, sp.y, sp.size * alpha).fill({ color: sp.color, alpha });
    }

    for (const arc of world.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = arc.life / arc.maxLife;
      this.vfxGraphics.moveTo(arc.points[0].x, arc.points[0].y);
      for (let i = 1; i < arc.points.length; i++) {
        this.vfxGraphics.lineTo(arc.points[i].x, arc.points[i].y);
      }
      this.vfxGraphics.stroke({ color: 0xfde047, width: 3.5, alpha });
      if (config.bloomStrength > 0.05) {
        this.glowGraphics.moveTo(arc.points[0].x, arc.points[0].y);
        for (let i = 1; i < arc.points.length; i++) {
          this.glowGraphics.lineTo(arc.points[i].x, arc.points[i].y);
        }
        this.glowGraphics.stroke({ color: 0xfacc15, width: 8, alpha: alpha * 0.7 });
      }
    }

    for (const ex of world.explosions) {
      const t = 1 - ex.life / ex.maxLife;
      const col = hexToNumber(ex.color);
      this.vfxGraphics
        .circle(ex.x, ex.y, ex.radius * (0.4 + t * 0.6))
        .stroke({ color: col, width: 4 * (1 - t), alpha: 1 - t });
    }
  }

  private renderDamageNumbers(world: GameWorld, config: VisualConfig): void {
    if (!config.showDamageNumbers) {
      for (const txt of this.damageTexts) txt.visible = false;
      return;
    }

    let idx = 0;
    for (let i = 0; i < world.damageNumbers.length; i++) {
      const dn = world.damageNumbers[i];
      let txt = this.damageTexts[idx];
      if (!txt) {
        txt = new Text({ text: '', style: this.dmgStyleNormal });
        txt.anchor.set(0.5);
        this.damageTexts.push(txt);
        this.textLayer.addChild(txt);
      }
      idx++;
      txt.visible = true;
      txt.style = dn.isHeal ? this.dmgStyleHeal : dn.crit ? this.dmgStyleCrit : this.dmgStyleNormal;
      txt.text = dn.isHeal ? `+${dn.value}` : `${dn.value}`;
      txt.position.set(dn.x, dn.y);
      txt.alpha = Math.min(1, (dn.life / dn.maxLife) * 1.4);
    }

    for (let i = idx; i < this.damageTexts.length; i++) {
      this.damageTexts[i].visible = false;
    }
  }

  private renderHitboxes(world: GameWorld, config: VisualConfig): void {
    this.hitboxGraphics.clear();
    if (!config.showHitboxes) return;

    const p = world.player;
    this.hitboxGraphics.circle(p.x, p.y, p.radius).stroke({ color: 0x22d3ee, width: 2 });

    for (const e of world.enemies) {
      if (!e.active) continue;
      this.hitboxGraphics.circle(e.x, e.y, e.radius).stroke({ color: 0xf43f5e, width: 1.5 });
    }
    for (const pr of world.projectiles) {
      if (!pr.active) continue;
      this.hitboxGraphics
        .circle(pr.x, pr.y, pr.radius)
        .stroke({ color: pr.fromPlayer ? 0x67e8f9 : 0xfb7185, width: 1 });
    }
  }
}

function lerpColor(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}
