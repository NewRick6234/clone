import React, { useRef, useState } from 'react';
import { Download, Palette, RotateCcw, Sliders, Sparkles, Upload, X } from 'lucide-react';
import { DEFAULT_VISUAL_CONFIG, VISUAL_PRESETS, VisualConfig } from '../visual/VisualConfig';

interface Props {
  open: boolean;
  config: VisualConfig;
  onChange: (next: VisualConfig) => void;
  onClose: () => void;
}

type TabId = 'palette' | 'vfx' | 'camera' | 'presets';

export const VisualStudioDrawer: React.FC<Props> = ({ open, config, onChange, onClose }) => {
  const [tab, setTab] = useState<TabId>('palette');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const setField = <K extends keyof VisualConfig>(key: K, value: VisualConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `el-brujo-visual-${config.presetName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<VisualConfig>;
        onChange({ ...DEFAULT_VISUAL_CONFIG, ...parsed });
      } catch {
        alert('Arquivo JSON de preset visual inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <aside className="studio-drawer" onMouseDown={(e) => e.stopPropagation()}>
      <div
        style={{
          padding: '12px 14px',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
          <Palette size={17} color="#c084fc" />
          <span>Estúdio Visual (F2)</span>
        </div>
        <button className="btn" style={{ padding: '4px 8px' }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: '8px 10px' }}>
        <button className={`btn ${tab === 'palette' ? 'btn-active' : ''}`} onClick={() => setTab('palette')}>
          Cores
        </button>
        <button className={`btn ${tab === 'vfx' ? 'btn-active' : ''}`} onClick={() => setTab('vfx')}>
          VFX
        </button>
        <button className={`btn ${tab === 'camera' ? 'btn-active' : ''}`} onClick={() => setTab('camera')}>
          Filtros
        </button>
        <button className={`btn ${tab === 'presets' ? 'btn-active' : ''}`} onClick={() => setTab('presets')}>
          Presets
        </button>
      </div>

      <div className="studio-body">
        {tab === 'palette' && (
          <>
            <ColorRow label="Céu (Topo)" value={config.bgTop} onChange={(v) => setField('bgTop', v)} />
            <ColorRow label="Céu (Base)" value={config.bgBottom} onChange={(v) => setField('bgBottom', v)} />
            <ColorRow label="Chão" value={config.groundColor} onChange={(v) => setField('groundColor', v)} />
            <ColorRow label="Brilho do Chão / Bordas" value={config.groundAccent} onChange={(v) => setField('groundAccent', v)} />
            <ColorRow label="Plataformas" value={config.platformColor} onChange={(v) => setField('platformColor', v)} />
            <hr style={{ borderColor: 'rgba(255,255,255,0.08)', width: '100%' }} />
            <ColorRow label="El Brujo (Corpo)" value={config.playerColor} onChange={(v) => setField('playerColor', v)} />
            <ColorRow label="Asas & Cajado" value={config.playerAccent} onChange={(v) => setField('playerAccent', v)} />
            <ColorRow label="Tiros Aliados" value={config.playerProjectileColor} onChange={(v) => setField('playerProjectileColor', v)} />
            <ColorRow label="Inimigos (Base)" value={config.enemyColor} onChange={(v) => setField('enemyColor', v)} />
            <ColorRow label="Inimigos (Atiradores)" value={config.enemyAccent} onChange={(v) => setField('enemyAccent', v)} />
            <ColorRow label="Tiros Inimigos" value={config.enemyProjectileColor} onChange={(v) => setField('enemyProjectileColor', v)} />
            <ColorRow label="Orbes de Alma" value={config.soulColor} onChange={(v) => setField('soulColor', v)} />
            <div className="control-row">
              <label>Contorno de Legibilidade</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={config.outlineEnabled}
                  onChange={(e) => setField('outlineEnabled', e.target.checked)}
                />
                <input
                  type="color"
                  value={config.outlineColor}
                  onChange={(e) => setField('outlineColor', e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {tab === 'vfx' && (
          <>
            <SliderRow
              label="Opacidade Tiros Aliados"
              value={config.playerProjectileOpacity}
              min={0.1}
              max={1}
              step={0.05}
              display={`${Math.round(config.playerProjectileOpacity * 100)}%`}
              onChange={(v) => setField('playerProjectileOpacity', v)}
            />
            <SliderRow
              label="Densidade de Partículas"
              value={config.particleDensity}
              min={0}
              max={2}
              step={0.1}
              display={`${Math.round(config.particleDensity * 100)}%`}
              onChange={(v) => setField('particleDensity', v)}
            />
            <SliderRow
              label="Rastro dos Projéteis"
              value={config.trailLength}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(config.trailLength * 100)}%`}
              onChange={(v) => setField('trailLength', v)}
            />
            <SliderRow
              label="Partículas Ambientais"
              value={config.ambientParticles}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(config.ambientParticles * 100)}%`}
              onChange={(v) => setField('ambientParticles', v)}
            />
            <div className="control-row">
              <label>Números de Dano</label>
              <input
                type="checkbox"
                checked={config.showDamageNumbers}
                onChange={(e) => setField('showDamageNumbers', e.target.checked)}
              />
            </div>
            <div className="control-row">
              <label>Exibir Hitboxes (Calibração)</label>
              <input
                type="checkbox"
                checked={config.showHitboxes}
                onChange={(e) => setField('showHitboxes', e.target.checked)}
              />
            </div>
          </>
        )}

        {tab === 'camera' && (
          <>
            <SliderRow
              label="Bloom / Glow"
              value={config.bloomStrength}
              min={0}
              max={2}
              step={0.05}
              display={config.bloomStrength.toFixed(2)}
              onChange={(v) => setField('bloomStrength', v)}
            />
            <SliderRow
              label="Pixelização Retrô"
              value={config.pixelateSize}
              min={1}
              max={6}
              step={1}
              display={config.pixelateSize === 1 ? 'Desligado' : `${config.pixelateSize}x`}
              onChange={(v) => setField('pixelateSize', v)}
            />
            <SliderRow
              label="Scanlines (CRT)"
              value={config.scanlines}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(config.scanlines * 100)}%`}
              onChange={(v) => setField('scanlines', v)}
            />
            <SliderRow
              label="Vinheta"
              value={config.vignette}
              min={0}
              max={1}
              step={0.05}
              display={`${Math.round(config.vignette * 100)}%`}
              onChange={(v) => setField('vignette', v)}
            />
            <SliderRow
              label="Screen Shake"
              value={config.screenShake}
              min={0}
              max={2}
              step={0.05}
              display={`${Math.round(config.screenShake * 100)}%`}
              onChange={(v) => setField('screenShake', v)}
            />
            <SliderRow
              label="Hitstop (Impacto)"
              value={config.hitstop}
              min={0}
              max={1.5}
              step={0.05}
              display={`${Math.round(config.hitstop * 100)}%`}
              onChange={(v) => setField('hitstop', v)}
            />
            <SliderRow
              label="Saturação"
              value={config.saturation}
              min={0}
              max={2}
              step={0.05}
              display={config.saturation.toFixed(2)}
              onChange={(v) => setField('saturation', v)}
            />
            <SliderRow
              label="Contraste"
              value={config.contrast}
              min={0.5}
              max={1.6}
              step={0.05}
              display={config.contrast.toFixed(2)}
              onChange={(v) => setField('contrast', v)}
            />
            <SliderRow
              label="Brilho"
              value={config.brightness}
              min={0.6}
              max={1.5}
              step={0.05}
              display={config.brightness.toFixed(2)}
              onChange={(v) => setField('brightness', v)}
            />
          </>
        )}

        {tab === 'presets' && (
          <>
            <div style={{ fontSize: 12, opacity: 0.75 }}>
              Escolha um estilo pronto ou exporte/importe seu próprio preset visual:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {VISUAL_PRESETS.map((preset) => (
                <button
                  key={preset.presetName}
                  className={`btn ${config.presetName === preset.presetName ? 'btn-active' : ''}`}
                  style={{ justifyContent: 'space-between', padding: '10px 12px' }}
                  onClick={() => onChange({ ...preset })}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={14} />
                    {preset.presetName}
                  </span>
                  <span style={{ display: 'flex', gap: 4 }}>
                    <Swatch color={preset.bgBottom} />
                    <Swatch color={preset.playerColor} />
                    <Swatch color={preset.enemyColor} />
                  </span>
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
              <button className="btn" onClick={handleExport}>
                <Download size={14} /> Exportar JSON
              </button>
              <button className="btn" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} /> Importar JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImport}
              />
            </div>

            <button
              className="btn btn-danger"
              style={{ marginTop: 4 }}
              onClick={() => onChange({ ...DEFAULT_VISUAL_CONFIG })}
            >
              <RotateCcw size={14} /> Restaurar Padrão
            </button>
          </>
        )}
      </div>

      <div
        style={{
          padding: '10px 14px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          fontSize: 11,
          opacity: 0.65,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <Sliders size={13} /> Alterações são salvas automaticamente no navegador.
      </div>
    </aside>
  );
};

const ColorRow: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div className="control-row">
    <span>{label}</span>
    <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div className="control-col">
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span>{label}</span>
      <span style={{ opacity: 0.75, fontVariantNumeric: 'tabular-nums' }}>{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

const Swatch: React.FC<{ color: string }> = ({ color }) => (
  <span
    style={{
      width: 12,
      height: 12,
      borderRadius: 4,
      background: color,
      border: '1px solid rgba(255,255,255,0.35)',
    }}
  />
);
