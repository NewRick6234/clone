import { Rectangle, Texture } from 'pixi.js';
import { VisualSlotId } from '../core/types';
import { storageAdapter } from '../platform/StorageAdapter';
import { BuiltinPackId, generateBuiltinSlotCanvas } from './ProceduralArt';

export interface SlotDefinition {
  id: VisualSlotId;
  label: string;
  category: 'Jogador' | 'Inimigos' | 'Projéteis' | 'Arena' | 'Pickups';
  defaultScale: number;
  recommendedSize: string;
  defaultFlipWithAim: boolean;
}

export const VISUAL_SLOTS: SlotDefinition[] = [
  { id: 'player.body', label: 'El Brujo (Corpo)', category: 'Jogador', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: true },
  { id: 'player.wings', label: 'Asas do Brujo', category: 'Jogador', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: false },
  { id: 'player.staff', label: 'Cajado / Arma', category: 'Jogador', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: false },
  { id: 'projectile.player', label: 'Tiro Aliado', category: 'Projéteis', defaultScale: 1, recommendedSize: '64x64', defaultFlipWithAim: false },
  { id: 'projectile.enemy', label: 'Tiro Inimigo', category: 'Projéteis', defaultScale: 1, recommendedSize: '64x64', defaultFlipWithAim: false },
  { id: 'enemy.chaser', label: 'Inimigo: Enxame', category: 'Inimigos', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: true },
  { id: 'enemy.shooter', label: 'Inimigo: Olho Atirador', category: 'Inimigos', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: false },
  { id: 'enemy.radial', label: 'Inimigo: Cultista Radial', category: 'Inimigos', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: false },
  { id: 'enemy.tank', label: 'Inimigo: Golias Tanque', category: 'Inimigos', defaultScale: 1.15, recommendedSize: '96x96', defaultFlipWithAim: true },
  { id: 'enemy.bomber', label: 'Inimigo: Volátil', category: 'Inimigos', defaultScale: 1, recommendedSize: '96x96', defaultFlipWithAim: false },
  { id: 'enemy.boss', label: 'Chefe: Guardião', category: 'Inimigos', defaultScale: 1.45, recommendedSize: '128x128', defaultFlipWithAim: false },
  { id: 'arena.background', label: 'Fundo da Arena', category: 'Arena', defaultScale: 1, recommendedSize: '1280x720', defaultFlipWithAim: false },
  { id: 'arena.ground', label: 'Textura do Chão', category: 'Arena', defaultScale: 1, recommendedSize: '128x32', defaultFlipWithAim: false },
  { id: 'arena.platform', label: 'Plataformas', category: 'Arena', defaultScale: 1, recommendedSize: '128x32', defaultFlipWithAim: false },
  { id: 'pickup.soul', label: 'Orbe de Alma', category: 'Pickups', defaultScale: 1, recommendedSize: '48x48', defaultFlipWithAim: false },
  { id: 'pickup.heart', label: 'Coração de Cura', category: 'Pickups', defaultScale: 1, recommendedSize: '48x48', defaultFlipWithAim: false },
];

export interface SlotOverrideMeta {
  hasCustomImage: boolean;
  scale: number;
  rotationOffsetDeg: number;
  flipWithAim: boolean;
  tintWithTheme: boolean;
  pixelArt: boolean;
  cols: number;
  rows: number;
  fps: number;
}

export interface BuiltinPackInfo {
  id: BuiltinPackId;
  name: string;
  description: string;
}

export const BUILTIN_PACKS: BuiltinPackInfo[] = [
  { id: 'arcane-vector', name: 'Arcano Vetorial', description: 'Formas místicas limpas com alto contraste e brilho.' },
  { id: 'retro-pixel', name: 'Pixel Sombrio', description: 'Sprites pixel art 16-bit gerados com bordas nítidas.' },
  { id: 'ink-sketch', name: 'Tinta & Contorno', description: 'Silhuetas marcadas com contorno forte.' },
];

export interface ResolvedSlotAsset {
  frames: Texture[];
  meta: SlotOverrideMeta;
  isCustom: boolean;
  previewDataUrl?: string;
}

interface PackSettingsState {
  activeBuiltinPack: BuiltinPackId;
  overrides: Partial<Record<VisualSlotId, SlotOverrideMeta>>;
}

const PACK_SETTINGS_KEY = 'el_brujo_art_pack_v1';
const BLOB_PREFIX = 'slot_art_';

export class AssetRegistry {
  private activeBuiltinPack: BuiltinPackId = 'arcane-vector';
  private overrides: Partial<Record<VisualSlotId, SlotOverrideMeta>> = {};
  private customDataUrls = new Map<VisualSlotId, string>();
  private resolved = new Map<VisualSlotId, ResolvedSlotAsset>();
  private listeners = new Set<() => void>();

  async init(): Promise<void> {
    const saved = storageAdapter.getJSON<PackSettingsState>(PACK_SETTINGS_KEY, {
      activeBuiltinPack: 'arcane-vector',
      overrides: {},
    });
    this.activeBuiltinPack = saved.activeBuiltinPack ?? 'arcane-vector';
    this.overrides = saved.overrides ?? {};

    // Load custom image blobs from IndexedDB
    await Promise.all(
      VISUAL_SLOTS.map(async (slot) => {
        const meta = this.overrides[slot.id];
        if (meta?.hasCustomImage) {
          const url = await storageAdapter.loadBlobData(BLOB_PREFIX + slot.id);
          if (url) {
            this.customDataUrls.set(slot.id, url);
          } else {
            meta.hasCustomImage = false;
          }
        }
      })
    );

    await this.rebuildAll();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private persistSettings(): void {
    storageAdapter.setJSON<PackSettingsState>(PACK_SETTINGS_KEY, {
      activeBuiltinPack: this.activeBuiltinPack,
      overrides: this.overrides,
    });
  }

  getActiveBuiltinPack(): BuiltinPackId {
    return this.activeBuiltinPack;
  }

  async setBuiltinPack(packId: BuiltinPackId): Promise<void> {
    this.activeBuiltinPack = packId;
    this.persistSettings();
    await this.rebuildAll();
    this.notify();
  }

  getSlotMeta(slotId: VisualSlotId): SlotOverrideMeta {
    const def = VISUAL_SLOTS.find((s) => s.id === slotId)!;
    const existing = this.overrides[slotId];
    return {
      hasCustomImage: existing?.hasCustomImage ?? false,
      scale: existing?.scale ?? def.defaultScale,
      rotationOffsetDeg: existing?.rotationOffsetDeg ?? 0,
      flipWithAim: existing?.flipWithAim ?? def.defaultFlipWithAim,
      tintWithTheme: existing?.tintWithTheme ?? !(existing?.hasCustomImage ?? false),
      pixelArt: existing?.pixelArt ?? this.activeBuiltinPack === 'retro-pixel',
      cols: existing?.cols ?? 1,
      rows: existing?.rows ?? 1,
      fps: existing?.fps ?? 8,
    };
  }

  getResolved(slotId: VisualSlotId): ResolvedSlotAsset | undefined {
    return this.resolved.get(slotId);
  }

  async setCustomImage(slotId: VisualSlotId, dataUrl: string): Promise<void> {
    await storageAdapter.saveBlobData(BLOB_PREFIX + slotId, dataUrl);
    this.customDataUrls.set(slotId, dataUrl);
    const current = this.getSlotMeta(slotId);
    this.overrides[slotId] = {
      ...current,
      hasCustomImage: true,
      tintWithTheme: false, // Preserve user artwork colors by default
    };
    this.persistSettings();
    await this.rebuildSlot(slotId);
    this.notify();
  }

  async updateSlotMeta(slotId: VisualSlotId, patch: Partial<SlotOverrideMeta>): Promise<void> {
    const current = this.getSlotMeta(slotId);
    this.overrides[slotId] = { ...current, ...patch };
    this.persistSettings();
    await this.rebuildSlot(slotId);
    this.notify();
  }

  async clearSlotCustomImage(slotId: VisualSlotId): Promise<void> {
    await storageAdapter.deleteBlobData(BLOB_PREFIX + slotId);
    this.customDataUrls.delete(slotId);
    delete this.overrides[slotId];
    this.persistSettings();
    await this.rebuildSlot(slotId);
    this.notify();
  }

  async clearAllCustomImages(): Promise<void> {
    await Promise.all(
      VISUAL_SLOTS.map((s) => storageAdapter.deleteBlobData(BLOB_PREFIX + s.id))
    );
    this.customDataUrls.clear();
    this.overrides = {};
    this.persistSettings();
    await this.rebuildAll();
    this.notify();
  }

  exportPackJSON(): string {
    const images: Partial<Record<VisualSlotId, string>> = {};
    for (const [slotId, url] of this.customDataUrls.entries()) {
      images[slotId] = url;
    }
    return JSON.stringify(
      {
        game: 'El Brujo',
        version: 1,
        basePack: this.activeBuiltinPack,
        overrides: this.overrides,
        images,
      },
      null,
      2
    );
  }

  async importPackJSON(raw: string): Promise<void> {
    const parsed = JSON.parse(raw) as {
      basePack?: BuiltinPackId;
      overrides?: Partial<Record<VisualSlotId, SlotOverrideMeta>>;
      images?: Partial<Record<VisualSlotId, string>>;
    };
    await this.clearAllCustomImages();
    if (parsed.basePack) {
      this.activeBuiltinPack = parsed.basePack;
    }
    if (parsed.overrides) {
      this.overrides = parsed.overrides;
    }
    if (parsed.images) {
      for (const [slotId, url] of Object.entries(parsed.images) as [VisualSlotId, string][]) {
        if (url) {
          await storageAdapter.saveBlobData(BLOB_PREFIX + slotId, url);
          this.customDataUrls.set(slotId, url);
        }
      }
    }
    this.persistSettings();
    await this.rebuildAll();
    this.notify();
  }

  private async rebuildAll(): Promise<void> {
    await Promise.all(VISUAL_SLOTS.map((s) => this.rebuildSlot(s.id)));
  }

  private async rebuildSlot(slotId: VisualSlotId): Promise<void> {
    const meta = this.getSlotMeta(slotId);
    const customUrl = meta.hasCustomImage ? this.customDataUrls.get(slotId) : undefined;

    if (customUrl) {
      try {
        const img = await loadHtmlImage(customUrl);
        const baseTex = Texture.from(img);
        baseTex.source.scaleMode = meta.pixelArt ? 'nearest' : 'linear';
        const frames = sliceTexture(baseTex, meta.cols, meta.rows);
        this.resolved.set(slotId, {
          frames,
          meta,
          isCustom: true,
          previewDataUrl: customUrl,
        });
        return;
      } catch {
        // Fallback to builtin if image fails to decode
      }
    }

    const canvas = generateBuiltinSlotCanvas(this.activeBuiltinPack, slotId);
    const tex = Texture.from(canvas);
    tex.source.scaleMode = meta.pixelArt || this.activeBuiltinPack === 'retro-pixel' ? 'nearest' : 'linear';
    this.resolved.set(slotId, {
      frames: [tex],
      meta: { ...meta, tintWithTheme: slotId !== 'pickup.heart' },
      isCustom: false,
      previewDataUrl: canvas.toDataURL(),
    });
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function sliceTexture(baseTex: Texture, cols: number, rows: number): Texture[] {
  const safeCols = Math.max(1, Math.floor(cols));
  const safeRows = Math.max(1, Math.floor(rows));
  if (safeCols === 1 && safeRows === 1) return [baseTex];

  const fw = Math.floor(baseTex.width / safeCols);
  const fh = Math.floor(baseTex.height / safeRows);
  if (fw <= 0 || fh <= 0) return [baseTex];

  const frames: Texture[] = [];
  for (let r = 0; r < safeRows; r++) {
    for (let c = 0; c < safeCols; c++) {
      frames.push(
        new Texture({
          source: baseTex.source,
          frame: new Rectangle(c * fw, r * fh, fw, fh),
        })
      );
    }
  }
  return frames;
}
