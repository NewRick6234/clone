import React, { useState } from 'react';
import { Crown, Flame, ShoppingBag, X } from 'lucide-react';
import { MetaSaveData, MetaUpgradeDef } from '../core/types';
import { getUpgradeCost, HATS, META_UPGRADES } from '../game/meta/metaData';

interface Props {
  open: boolean;
  meta: MetaSaveData;
  onUpdateMeta: (next: MetaSaveData) => void;
  onClose: () => void;
}

export const MetaShopModal: React.FC<Props> = ({ open, meta, onUpdateMeta, onClose }) => {
  const [tab, setTab] = useState<'upgrades' | 'hats'>('upgrades');

  if (!open) return null;

  const buyUpgrade = (def: MetaUpgradeDef) => {
    const lvl = meta.levels[def.id];
    const cost = getUpgradeCost(def, lvl);
    if (lvl >= def.maxLevel || meta.souls < cost) return;
    onUpdateMeta({
      ...meta,
      souls: meta.souls - cost,
      levels: { ...meta.levels, [def.id]: lvl + 1 },
    });
  };

  const handleHat = (hatId: string, cost: number) => {
    const unlocked = meta.unlockedHats.includes(hatId);
    if (unlocked) {
      onUpdateMeta({ ...meta, equippedHat: hatId });
      return;
    }
    if (meta.souls < cost) return;
    onUpdateMeta({
      ...meta,
      souls: meta.souls - cost,
      unlockedHats: [...meta.unlockedHats, hatId],
      equippedHat: hatId,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ maxWidth: 820 }} onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShoppingBag size={21} color="#34d399" /> Santuário das Almas
            </h2>
            <div style={{ fontSize: 13, marginTop: 4, color: '#34d399', fontWeight: 700 }}>
              <Flame size={14} style={{ verticalAlign: 'text-bottom' }} /> {meta.souls} Almas disponíveis
            </div>
          </div>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Fechar
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button className={`btn ${tab === 'upgrades' ? 'btn-active' : ''}`} onClick={() => setTab('upgrades')}>
            Bênçãos Permanentes
          </button>
          <button className={`btn ${tab === 'hats' ? 'btn-active' : ''}`} onClick={() => setTab('hats')}>
            <Crown size={14} /> Chapéus & Modificadores
          </button>
        </div>

        {tab === 'upgrades' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginTop: 14 }}>
            {META_UPGRADES.map((def) => {
              const lvl = meta.levels[def.id];
              const maxed = lvl >= def.maxLevel;
              const cost = getUpgradeCost(def, lvl);
              return (
                <div
                  key={def.id}
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>{def.name}</span>
                    <span style={{ color: '#c084fc', fontSize: 12 }}>
                      Nv {lvl}/{def.maxLevel}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.78, flex: 1 }}>{def.description}</div>
                  <button
                    className="btn btn-primary"
                    disabled={maxed || meta.souls < cost}
                    onClick={() => buyUpgrade(def)}
                  >
                    {maxed ? 'Nível Máximo' : `Melhorar (${cost} Almas)`}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12, marginTop: 14 }}>
            {HATS.map((hat) => {
              const unlocked = meta.unlockedHats.includes(hat.id);
              const equipped = meta.equippedHat === hat.id;
              return (
                <div
                  key={hat.id}
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: `1px solid ${equipped ? '#38bdf8' : 'rgba(255,255,255,0.12)'}`,
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{hat.name}</div>
                  <div style={{ fontSize: 12, opacity: 0.8, flex: 1 }}>{hat.description}</div>
                  <button
                    className={`btn ${equipped ? 'btn-active' : 'btn-primary'}`}
                    disabled={!unlocked && meta.souls < hat.cost}
                    onClick={() => handleHat(hat.id, hat.cost)}
                  >
                    {equipped ? 'Equipado' : unlocked ? 'Equipar' : `Desbloquear (${hat.cost} Almas)`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
