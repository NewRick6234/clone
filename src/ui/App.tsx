import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Image as ImageIcon,
  Maximize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SynthAudio } from '../audio/SynthAudio';
import { GamePhase, MetaSaveData } from '../core/types';
import { HATS, loadMetaSave, persistMetaSave } from '../game/meta/metaData';
import { ARENA_HEIGHT, ARENA_WIDTH, GameWorld, InputState } from '../game/simulation/GameWorld';
import { platformAdapter } from '../platform/PlatformAdapter';
import { AssetRegistry } from '../visual/AssetRegistry';
import { PixiRenderer } from '../visual/PixiRenderer';
import { loadVisualConfig, saveVisualConfig, VisualConfig } from '../visual/VisualConfig';
import { ArtPackModal } from './ArtPackModal';
import { CardDraftModal } from './CardDraftModal';
import { MetaShopModal } from './MetaShopModal';
import { VisualStudioDrawer } from './VisualStudioDrawer';

interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  airJumpsLeft: number;
  maxAirJumps: number;
  wave: number;
  score: number;
  kills: number;
  runSouls: number;
  enemiesRemaining: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  fps: number;
  dpsEstimate: number;
  projCount: number;
}

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<GameWorld>(new GameWorld());
  const audioRef = useRef<SynthAudio>(new SynthAudio());
  const assetsRef = useRef<AssetRegistry>(new AssetRegistry());
  const rendererRef = useRef<PixiRenderer | null>(null);

  const [visualConfig, setVisualConfig] = useState<VisualConfig>(() => loadVisualConfig());
  const visualConfigRef = useRef<VisualConfig>(visualConfig);

  const [meta, setMeta] = useState<MetaSaveData>(() => loadMetaSave());
  const metaRef = useRef<MetaSaveData>(meta);

  const [studioOpen, setStudioOpen] = useState(false);
  const [artModalOpen, setArtModalOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [autoFire, setAutoFire] = useState(false);
  const [muted, setMuted] = useState(false);
  const [assetTick, setAssetTick] = useState(0);

  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    shoot: false,
    autoFire: false,
    mouseX: ARENA_WIDTH / 2 + 120,
    mouseY: ARENA_HEIGHT / 2,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'menu',
    hp: 100,
    maxHp: 100,
    airJumpsLeft: 2,
    maxAirJumps: 2,
    wave: 1,
    score: 0,
    kills: 0,
    runSouls: 0,
    enemiesRemaining: 0,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 1,
    fps: 60,
    dpsEstimate: 77,
    projCount: 1,
  });

  const gameOverCreditedRef = useRef(false);

  const updateVisualConfig = (next: VisualConfig) => {
    visualConfigRef.current = next;
    setVisualConfig(next);
    saveVisualConfig(next);
    rendererRef.current?.applyVisualConfig(next);
  };

  const updateMeta = (next: MetaSaveData) => {
    metaRef.current = next;
    setMeta(next);
    persistMetaSave(next);
  };

  useEffect(() => {
    inputRef.current.autoFire = autoFire;
  }, [autoFire]);

  // Initialize AssetRegistry + PixiRenderer + Main 60Hz Simulation Loop
  useEffect(() => {
    let mounted = true;
    let rafId = 0;

    const assets = assetsRef.current;
    const unsubAssets = assets.subscribe(() => setAssetTick((t) => t + 1));

    const setup = async () => {
      await assets.init();
      if (!mounted || !hostRef.current) return;

      const renderer = new PixiRenderer(hostRef.current, assets);
      rendererRef.current = renderer;
      await renderer.init(visualConfigRef.current);

      let lastTime = performance.now();
      let accumulator = 0;
      const fixedDt = 1 / 60;
      let frames = 0;
      let fpsTimer = 0;
      let currentFps = 60;
      let hudTimer = 0;

      const tick = (now: number) => {
        if (!mounted) return;
        const rawDt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        frames++;
        fpsTimer += rawDt;
        if (fpsTimer >= 0.5) {
          currentFps = Math.round(frames / fpsTimer);
          frames = 0;
          fpsTimer = 0;
        }

        const world = worldRef.current;
        const effectiveDt = renderer.consumeHitstop(rawDt);
        accumulator += effectiveDt;

        while (accumulator >= fixedDt) {
          world.step(fixedDt, inputRef.current);
          inputRef.current.jumpPressed = false;

          if (world.events.length > 0) {
            for (const ev of world.events) {
              audioRef.current.handleEvent(ev);
            }
            renderer.processEvents(world.events, visualConfigRef.current);
          }

          if (world.phase === 'gameover' && !gameOverCreditedRef.current) {
            gameOverCreditedRef.current = true;
            const prev = metaRef.current;
            const nextMeta: MetaSaveData = {
              ...prev,
              souls: prev.souls + world.runSouls,
              highWave: Math.max(prev.highWave, world.wave),
              highScore: Math.max(prev.highScore, world.score),
            };
            updateMeta(nextMeta);
            platformAdapter.submitScore(world.wave, world.score);
          }
          accumulator -= fixedDt;
        }

        renderer.render(world, visualConfigRef.current, rawDt);

        hudTimer += rawDt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          const boss = world.getActiveBoss();
          setHud({
            phase: world.phase,
            hp: Math.ceil(world.player.hp),
            maxHp: world.player.maxHp,
            airJumpsLeft: world.player.airJumpsLeft,
            maxAirJumps: world.stats.maxAirJumps,
            wave: world.wave,
            score: world.score,
            kills: world.kills,
            runSouls: world.runSouls,
            enemiesRemaining: world.waveEnemiesToSpawn + world.getActiveEnemyCount(),
            bossName: boss ? `Guardião do Eclipse (Wave ${world.wave})` : null,
            bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
            bossMaxHp: boss ? boss.maxHp : 1,
            fps: currentFps,
            dpsEstimate: Math.round(
              world.stats.damage * world.stats.fireRate * world.stats.projectileCount
            ),
            projCount: world.stats.projectileCount,
          });
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    void setup();

    return () => {
      mounted = false;
      unsubAssets();
      cancelAnimationFrame(rafId);
      rendererRef.current?.destroy();
      rendererRef.current = null;
    };
  }, []);

  // Keyboard & Mouse bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const world = worldRef.current;
      const inp = inputRef.current;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = true;
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
        if (!inp.up) inp.jumpPressed = true;
        inp.up = true;
        if (e.code === 'Space') e.preventDefault();
      }

      if (e.code === 'KeyF') {
        setAutoFire((prev) => !prev);
      }

      if (e.code === 'F2') {
        e.preventDefault();
        setStudioOpen((v) => !v);
      }
      if (e.code === 'F3') {
        e.preventDefault();
        setArtModalOpen((v) => !v);
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (artModalOpen) {
          setArtModalOpen(false);
        } else if (shopOpen) {
          setShopOpen(false);
        } else if (studioOpen) {
          setStudioOpen(false);
        } else if (world.phase === 'playing') {
          world.phase = 'paused';
        } else if (world.phase === 'paused') {
          world.phase = 'playing';
        }
      }

      if (world.phase === 'draft') {
        if (e.key === '1') world.selectDraftCard(0);
        if (e.key === '2') world.selectDraftCard(1);
        if (e.key === '3') world.selectDraftCard(2);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const inp = inputRef.current;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') inp.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') inp.right = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') inp.down = false;
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') inp.up = false;
    };

    const onBlur = () => {
      const inp = inputRef.current;
      inp.left = false;
      inp.right = false;
      inp.up = false;
      inp.down = false;
      inp.shoot = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [artModalOpen, shopOpen, studioOpen]);

  const updateMousePos = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = hostRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    inputRef.current.mouseX = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    inputRef.current.mouseY = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
  };

  const handleStartRun = () => {
    gameOverCreditedRef.current = false;
    setShopOpen(false);
    setArtModalOpen(false);
    worldRef.current.startNewRun(metaRef.current);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current.setMuted(next);
  };

  const equippedHat = HATS.find((h) => h.id === meta.equippedHat) ?? HATS[0];
  const world = worldRef.current;

  return (
    <div className="app-shell">
      <div
        className="game-stage-wrap"
        onMouseMove={updateMousePos}
        onMouseDown={(e) => {
          updateMousePos(e);
          if (e.button === 0 && worldRef.current.phase === 'playing' && !studioOpen && !artModalOpen) {
            inputRef.current.shoot = true;
          }
        }}
        onMouseUp={() => {
          inputRef.current.shoot = false;
        }}
        onMouseLeave={() => {
          inputRef.current.shoot = false;
        }}
      >
        <div ref={hostRef} className="pixi-host" />

        {/* Scanlines & Vignette PostFX overlay */}
        {(visualConfig.scanlines > 0 || visualConfig.vignette > 0) && (
          <div
            className="postfx-overlay"
            style={{
              backgroundImage: [
                visualConfig.vignette > 0
                  ? `radial-gradient(circle at center, transparent 48%, rgba(0,0,0,${visualConfig.vignette * 0.85}) 100%)`
                  : '',
                visualConfig.scanlines > 0
                  ? `repeating-linear-gradient(0deg, rgba(0,0,0,${visualConfig.scanlines * 0.38}) 0px, rgba(0,0,0,${visualConfig.scanlines * 0.38}) 1px, transparent 1px, transparent 3px)`
                  : '',
              ]
                .filter(Boolean)
                .join(', '),
            }}
          />
        )}

        {/* Top HUD */}
        <div className="hud-top">
          <div className="hud-panel">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ fontWeight: 700 }}>HP {hud.hp}/{hud.maxHp}</span>
                <span style={{ opacity: 0.75 }}>Asas: {hud.airJumpsLeft}/{hud.maxAirJumps}</span>
              </div>
              <div className="hp-bar-outer">
                <div
                  className="hp-bar-inner"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }}
                />
              </div>
            </div>

            <div style={{ borderLeft: '1px solid rgba(255,255,255,0.12)', paddingLeft: 12, fontSize: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>WAVE {hud.wave}</div>
              <div style={{ opacity: 0.75 }}>Inimigos: {hud.enemiesRemaining}</div>
            </div>

            <div style={{ borderLeft: '1px solid rgba(255,255,255,0.12)', paddingLeft: 12, fontSize: 12 }}>
              <div style={{ color: '#34d399', fontWeight: 700 }}>
                <Flame size={13} style={{ verticalAlign: 'text-bottom' }} /> {hud.runSouls} Almas
              </div>
              <div style={{ opacity: 0.75 }}>Pontos: {hud.score} · {hud.fps} FPS</div>
            </div>
          </div>

          <div className="hud-panel" style={{ gap: 6 }}>
            <button
              className={`btn ${autoFire ? 'btn-active' : ''}`}
              title="Auto-Fire (F)"
              onClick={() => setAutoFire((v) => !v)}
            >
              Auto-Tiro [F]
            </button>
            <button
              className={`btn ${studioOpen ? 'btn-active' : ''}`}
              onClick={() => setStudioOpen((v) => !v)}
            >
              <Palette size={15} /> Visual [F2]
            </button>
            <button
              className={`btn ${artModalOpen ? 'btn-active' : ''}`}
              onClick={() => setArtModalOpen(true)}
            >
              <ImageIcon size={15} /> Trocar Arte [F3]
            </button>
            <button className="btn" onClick={toggleMute} title="Som">
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            {hud.phase === 'playing' || hud.phase === 'paused' ? (
              <button
                className="btn"
                onClick={() => {
                  world.phase = world.phase === 'playing' ? 'paused' : 'playing';
                }}
                title="Pausar (Esc)"
              >
                {hud.phase === 'paused' ? <Play size={15} /> : <Pause size={15} />}
              </button>
            ) : null}
            <button className="btn" onClick={() => platformAdapter.toggleFullscreen()} title="Tela Cheia">
              <Maximize2 size={15} />
            </button>
          </div>
        </div>

        {/* Boss Bar */}
        {hud.bossName && hud.phase === 'playing' && (
          <div className="boss-bar-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
              <span>{hud.bossName}</span>
              <span>
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="boss-bar-outer">
              <div
                className="boss-bar-inner"
                style={{ width: `${(hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Main Menu */}
        {hud.phase === 'menu' && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 640, textAlign: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', color: '#c084fc' }}>
                ARENA ROGUELITE CUSTOMIZÁVEL
              </div>
              <h1 style={{ fontSize: 52, margin: '6px 0 8px', letterSpacing: '-0.03em' }}>EL BRUJO</h1>
              <p style={{ margin: '0 auto 18px', maxWidth: 480, fontSize: 14, opacity: 0.8, lineHeight: 1.5 }}>
                Voe pela arena, quebre o jogo com cartas arcanas acumulativas e personalize qualquer sprite, paleta ou filtro em tempo real.
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 18,
                  fontSize: 13,
                  marginBottom: 20,
                  opacity: 0.9,
                }}
              >
                <span style={{ color: '#34d399', fontWeight: 700 }}>Almas: {meta.souls}</span>
                <span>Recorde Wave: {meta.highWave}</span>
                <span>Chapéu: {equippedHat.name}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10 }}>
                <button className="btn btn-primary" style={{ padding: '12px 28px', fontSize: 16 }} onClick={handleStartRun}>
                  <Play size={18} /> Jogar Run
                </button>
                <button className="btn" style={{ padding: '12px 18px' }} onClick={() => setShopOpen(true)}>
                  <ShoppingBag size={16} /> Santuário ({meta.souls})
                </button>
                <button className="btn" style={{ padding: '12px 18px' }} onClick={() => setArtModalOpen(true)}>
                  <ImageIcon size={16} /> Trocar Arte
                </button>
                <button className="btn" style={{ padding: '12px 18px' }} onClick={() => setStudioOpen(true)}>
                  <Palette size={16} /> Estúdio Visual
                </button>
              </div>

              <div style={{ marginTop: 22, fontSize: 12, opacity: 0.65 }}>
                Controles: <b>A / D</b> mover · <b>W / Espaço</b> pular e voar · <b>Mouse</b> mirar & atirar · <b>F</b> auto-tiro · <b>F2 / F3</b> customizar
              </div>
            </div>
          </div>
        )}

        {/* Pause Menu */}
        {hud.phase === 'paused' && !artModalOpen && !shopOpen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420, textAlign: 'center' }}>
              <h2 style={{ marginTop: 0 }}>Jogo Pausado</h2>
              <p style={{ fontSize: 13, opacity: 0.75 }}>
                Você pode abrir o Estúdio Visual [F2] ou Trocar Arte [F3] sem perder seu progresso atual.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
                <button className="btn btn-primary" onClick={() => { world.phase = 'playing'; }}>
                  <Play size={16} /> Continuar
                </button>
                <button className="btn" onClick={() => setStudioOpen(true)}>
                  <Palette size={16} /> Abrir Estúdio Visual
                </button>
                <button className="btn" onClick={() => setArtModalOpen(true)}>
                  <ImageIcon size={16} /> Trocar Arte / Sprites
                </button>
                <button className="btn btn-danger" onClick={() => { world.phase = 'menu'; }}>
                  Voltar ao Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Draft Modal */}
        {hud.phase === 'draft' && (
          <CardDraftModal
            wave={hud.wave}
            cards={world.draftOptions}
            ownedCards={world.ownedCards}
            rerollsLeft={world.rerollsLeft}
            onSelect={(idx) => world.selectDraftCard(idx)}
            onReroll={() => world.rerollDraft()}
          />
        )}

        {/* Game Over Modal */}
        {hud.phase === 'gameover' && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fb7185', letterSpacing: '0.1em' }}>
                FIM DA RUN
              </div>
              <h2 style={{ margin: '6px 0 12px', fontSize: 32 }}>El Brujo Caiu</h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 10,
                  background: 'rgba(255,255,255,0.04)',
                  padding: 14,
                  borderRadius: 12,
                  marginBottom: 18,
                  fontSize: 14,
                }}
              >
                <div>Wave Alcançada: <b>{hud.wave}</b></div>
                <div>Abates: <b>{hud.kills}</b></div>
                <div>Pontuação: <b>{hud.score}</b></div>
                <div style={{ color: '#34d399' }}>Almas Ganhas: <b>+{hud.runSouls}</b></div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={handleStartRun}>
                  <RotateCcw size={16} /> Jogar Novamente
                </button>
                <button className="btn" onClick={() => setShopOpen(true)}>
                  <ShoppingBag size={16} /> Santuário ({meta.souls})
                </button>
                <button className="btn" onClick={() => { world.phase = 'menu'; }}>
                  Menu Principal
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Visual Studio Drawer */}
        <VisualStudioDrawer
          open={studioOpen}
          config={visualConfig}
          onChange={updateVisualConfig}
          onClose={() => setStudioOpen(false)}
        />

        {/* Art Pack Customizer */}
        <ArtPackModal
          open={artModalOpen}
          assets={assetsRef.current}
          tick={assetTick}
          onClose={() => setArtModalOpen(false)}
          showHitboxes={visualConfig.showHitboxes}
          onToggleHitboxes={() =>
            updateVisualConfig({ ...visualConfig, showHitboxes: !visualConfig.showHitboxes })
          }
        />

        {/* Meta Progression Shop */}
        <MetaShopModal
          open={shopOpen}
          meta={meta}
          onUpdateMeta={updateMeta}
          onClose={() => setShopOpen(false)}
        />
      </div>
    </div>
  );
};
