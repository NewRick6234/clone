import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { CardDefinition } from '../core/types';

interface Props {
  wave: number;
  cards: CardDefinition[];
  ownedCards: Record<string, number>;
  rerollsLeft: number;
  onSelect: (index: number) => void;
  onReroll: () => void;
}

const RARITY_LABELS: Record<CardDefinition['rarity'], string> = {
  common: 'Comum',
  rare: 'Rara',
  epic: 'Épica',
  legendary: 'Lendária',
};

export const CardDraftModal: React.FC<Props> = ({
  wave,
  cards,
  ownedCards,
  rerollsLeft,
  onSelect,
  onReroll,
}) => {
  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 880 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#c084fc', letterSpacing: '0.08em' }}>
              WAVE {wave} CONCLUÍDA
            </div>
            <h2 style={{ margin: '4px 0 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="#fde047" /> Escolha um Poder Arcano
            </h2>
            <div style={{ fontSize: 12, opacity: 0.72, marginTop: 4 }}>
              Toda carta escolhida também concede +7% de velocidade de tiro.
            </div>
          </div>

          <button className="btn" disabled={rerollsLeft <= 0} onClick={onReroll}>
            <RefreshCw size={15} /> Reroll ({rerollsLeft})
          </button>
        </div>

        <div className="draft-grid">
          {cards.map((card, idx) => {
            const stacks = ownedCards[card.id] ?? 0;
            return (
              <button
                key={card.id}
                className="draft-card"
                style={{ borderColor: card.accent }}
                onClick={() => onSelect(idx)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    className="badge"
                    style={{
                      background: `${card.accent}28`,
                      color: card.accent,
                      border: `1px solid ${card.accent}66`,
                    }}
                  >
                    {card.tag} · {RARITY_LABELS[card.rarity]}
                  </span>
                  <span style={{ fontSize: 12, opacity: 0.65 }}>[{idx + 1}]</span>
                </div>

                <div style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>{card.name}</div>
                <div style={{ fontSize: 13, lineHeight: 1.45, color: 'rgba(248,250,252,0.85)', flex: 1 }}>
                  {card.description}
                </div>

                <div style={{ fontSize: 11, opacity: 0.65 }}>
                  {stacks > 0 ? `Acumulado: ${stacks}x` : 'Novo efeito'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
