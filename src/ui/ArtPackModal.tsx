import React, { useRef, useState } from 'react';
import { Download, Image as ImageIcon, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { VisualSlotId } from '../core/types';
import { AssetRegistry, BUILTIN_PACKS, SlotDefinition, VISUAL_SLOTS } from '../visual/AssetRegistry';

interface Props {
  open: boolean;
  assets: AssetRegistry;
  tick: number;
  onClose: () => void;
  showHitboxes: boolean;
  onToggleHitboxes: () => void;
}

const CATEGORIES: Array<'Todos' | SlotDefinition['category']> = [
  'Todos',
  'Jogador',
  'Inimigos',
  'Projéteis',
  'Arena',
  'Pickups',
];

export const ArtPackModal: React.FC<Props> = ({
  open,
  assets,
  onClose,
  showHitboxes,
  onToggleHitboxes,
}) => {
  const [category, setCategory] = useState<'Todos' | SlotDefinition['category']>('Todos');
  const [dragSlot, setDragSlot] = useState<VisualSlotId | null>(null);
  const packImportRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const activePack = assets.getActiveBuiltinPack();
  const visibleSlots =
    category === 'Todos' ? VISUAL_SLOTS : VISUAL_SLOTS.filter((s) => s.category === category);

  const handleFile = (slotId: VisualSlotId, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void assets.setCustomImage(slotId, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportPack = () => {
    const json = assets.exportPackJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'el-brujo-art-pack.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPack = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      void assets.importPackJSON(String(reader.result)).catch(() => {
        alert('Não foi possível importar o pacote de arte.');
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
              <ImageIcon size={22} color="#38bdf8" /> Trocar Arte & Sprites (F3)
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.75 }}>
              Alterne o estilo base ou arraste PNG / WebP / SVG direto para qualquer entidade sem alterar hitboxes.
            </p>
          </div>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Fechar
          </button>
        </div>

        {/* Built-in Pack Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginTop: 16 }}>
          {BUILTIN_PACKS.map((pack) => (
            <button
              key={pack.id}
              className={`btn ${activePack === pack.id ? 'btn-active' : ''}`}
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '10px 12px',
                textAlign: 'left',
              }}
              onClick={() => void assets.setBuiltinPack(pack.id)}
            >
              <span style={{ fontWeight: 700 }}>{pack.name}</span>
              <span style={{ fontSize: 11, opacity: 0.75, fontWeight: 400 }}>{pack.description}</span>
            </button>
          ))}
        </div>

        {/* Toolbar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginTop: 16,
            paddingBottom: 10,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`btn ${category === cat ? 'btn-active' : ''}`}
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              className={`btn ${showHitboxes ? 'btn-active' : ''}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={onToggleHitboxes}
            >
              {showHitboxes ? 'Hitboxes: Visíveis' : 'Hitboxes: Ocultas'}
            </button>
            <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handleExportPack}>
              <Download size={13} /> Exportar Pack
            </button>
            <button
              className="btn"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => packImportRef.current?.click()}
            >
              <Upload size={13} /> Importar Pack
            </button>
            <button
              className="btn btn-danger"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => void assets.clearAllCustomImages()}
            >
              <Trash2 size={13} /> Limpar Custom
            </button>
            <input
              ref={packImportRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleImportPack}
            />
          </div>
        </div>

        {/* Slots Grid */}
        <div className="slot-grid">
          {visibleSlots.map((slot) => {
            const resolved = assets.getResolved(slot.id);
            const meta = assets.getSlotMeta(slot.id);
            const isCustom = resolved?.isCustom ?? false;

            return (
              <div
                key={slot.id}
                className={`slot-card ${dragSlot === slot.id ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragSlot(slot.id);
                }}
                onDragLeave={() => setDragSlot(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragSlot(null);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(slot.id, file);
                }}
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <div className="slot-preview-box">
                    {resolved?.previewDataUrl && (
                      <img
                        src={resolved.previewDataUrl}
                        alt={slot.label}
                        style={{ imageRendering: meta.pixelArt ? 'pixelated' : 'auto' }}
                      />
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{slot.label}</div>
                    <div style={{ fontSize: 11, opacity: 0.65 }}>
                      {slot.category} · {slot.recommendedSize} {isCustom ? '· Custom' : '· Padrão'}
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      <label className="btn" style={{ padding: '4px 8px', fontSize: 11 }}>
                        <Upload size={12} /> Enviar Arte
                        <input
                          type="file"
                          accept="image/png,image/webp,image/svg+xml,image/gif,image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleFile(slot.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {isCustom && (
                        <button
                          className="btn btn-danger"
                          style={{ padding: '4px 8px', fontSize: 11 }}
                          title="Voltar ao padrão"
                          onClick={() => void assets.clearSlotCustomImage(slot.id)}
                        >
                          <RotateCcw size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Calibration controls */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
                  <label className="control-col">
                    <span>Escala: {meta.scale.toFixed(2)}x</span>
                    <input
                      type="range"
                      min={0.4}
                      max={2.6}
                      step={0.05}
                      value={meta.scale}
                      onChange={(e) =>
                        void assets.updateSlotMeta(slot.id, { scale: parseFloat(e.target.value) })
                      }
                    />
                  </label>
                  <label className="control-col">
                    <span>Rotação: {meta.rotationOffsetDeg}°</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={meta.rotationOffsetDeg}
                      onChange={(e) =>
                        void assets.updateSlotMeta(slot.id, { rotationOffsetDeg: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={meta.tintWithTheme}
                      onChange={(e) =>
                        void assets.updateSlotMeta(slot.id, { tintWithTheme: e.target.checked })
                      }
                    />
                    Colorir com Tema
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={meta.pixelArt}
                      onChange={(e) =>
                        void assets.updateSlotMeta(slot.id, { pixelArt: e.target.checked })
                      }
                    />
                    Pixel Nítido
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="checkbox"
                      checked={meta.flipWithAim}
                      onChange={(e) =>
                        void assets.updateSlotMeta(slot.id, { flipWithAim: e.target.checked })
                      }
                    />
                    Virar p/ Alvo
                  </label>
                </div>

                {isCustom && slot.id !== 'arena.background' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, fontSize: 11 }}>
                    <label className="control-col">
                      <span>Colunas</span>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={meta.cols}
                        onChange={(e) =>
                          void assets.updateSlotMeta(slot.id, { cols: Math.max(1, Number(e.target.value) || 1) })
                        }
                        style={{ background: '#090a1a', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, color: '#fff', padding: '3px 6px' }}
                      />
                    </label>
                    <label className="control-col">
                      <span>Linhas</span>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={meta.rows}
                        onChange={(e) =>
                          void assets.updateSlotMeta(slot.id, { rows: Math.max(1, Number(e.target.value) || 1) })
                        }
                        style={{ background: '#090a1a', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, color: '#fff', padding: '3px 6px' }}
                      />
                    </label>
                    <label className="control-col">
                      <span>FPS</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={meta.fps}
                        onChange={(e) =>
                          void assets.updateSlotMeta(slot.id, { fps: Math.max(1, Number(e.target.value) || 8) })
                        }
                        style={{ background: '#090a1a', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, color: '#fff', padding: '3px 6px' }}
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
