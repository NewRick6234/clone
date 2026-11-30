import { CardDefinition } from '../../core/types';

export const CARD_CATALOG: CardDefinition[] = [
  {
    id: 'multishot',
    name: 'Salva Arcana',
    description: '+1 projétil adicional por disparo e leve abertura angular.',
    rarity: 'rare',
    tag: 'TIROS',
    accent: '#38bdf8',
    apply: (s) => {
      s.projectileCount += 1;
      s.spreadDeg = Math.min(48, s.spreadDeg + 6);
    },
  },
  {
    id: 'double_multishot',
    name: 'Constelação Rubra',
    description: '+2 projéteis por disparo, -10% de dano por projétil.',
    rarity: 'epic',
    tag: 'TIROS',
    accent: '#a855f7',
    apply: (s) => {
      s.projectileCount += 2;
      s.spreadDeg = Math.min(58, s.spreadDeg + 10);
      s.damage = Math.max(4, s.damage * 0.9);
    },
  },
  {
    id: 'rapid_fire',
    name: 'Gatilho Etéreo',
    description: '+28% velocidade de ataque.',
    rarity: 'common',
    tag: 'CADÊNCIA',
    accent: '#22d3ee',
    apply: (s) => {
      s.fireRate *= 1.28;
    },
  },
  {
    id: 'arcane_might',
    name: 'Poder do Brujo',
    description: '+35% de dano base em todos os feitiços.',
    rarity: 'common',
    tag: 'DANO',
    accent: '#f43f5e',
    apply: (s) => {
      s.damage *= 1.35;
    },
  },
  {
    id: 'glass_cannon',
    name: 'Pacto de Vidro',
    description: '+75% de dano e +25% cadência, porém -25% Vida Máxima.',
    rarity: 'epic',
    tag: 'RISCO',
    accent: '#fb7185',
    apply: (s, p) => {
      s.damage *= 1.75;
      s.fireRate *= 1.25;
      s.maxHp = Math.max(30, Math.round(s.maxHp * 0.75));
      p.maxHp = s.maxHp;
      p.hp = Math.min(p.hp, p.maxHp);
    },
  },
  {
    id: 'pierce',
    name: 'Lança Espectral',
    description: 'Projéteis perfuram +2 inimigos extras.',
    rarity: 'rare',
    tag: 'PERFURAÇÃO',
    accent: '#60a5fa',
    apply: (s) => {
      s.pierce += 2;
    },
  },
  {
    id: 'bounce',
    name: 'Ecos da Arena',
    description: 'Projéteis ricocheteiam +2 vezes nas paredes, teto e chão.',
    rarity: 'rare',
    tag: 'RICOCHETE',
    accent: '#34d399',
    apply: (s) => {
      s.bounce += 2;
    },
  },
  {
    id: 'homing',
    name: 'Olhos Perseguidores',
    description: 'Projéteis fazem curva buscando o inimigo mais próximo.',
    rarity: 'epic',
    tag: 'TELEGUIADO',
    accent: '#c084fc',
    apply: (s) => {
      s.homing += 4.2;
    },
  },
  {
    id: 'chain_lightning',
    name: 'Ira da Tormenta',
    description: 'Acertos disparam raios elétricos para até +2 inimigos próximos.',
    rarity: 'epic',
    tag: 'ELÉTRICO',
    accent: '#fde047',
    apply: (s) => {
      s.chainLightning += 2;
    },
  },
  {
    id: 'split_shot',
    name: 'Fragmentação Prismática',
    description: 'Ao acertar, projéteis se dividem em +2 estilhaços menores.',
    rarity: 'legendary',
    tag: 'CAOS',
    accent: '#f59e0b',
    maxStacks: 3,
    apply: (s) => {
      s.splitCount += 2;
    },
  },
  {
    id: 'orbital',
    name: 'Satélites Sombrios',
    description: '+2 orbes giram ao redor de El Brujo causando dano e bloqueando tiros.',
    rarity: 'epic',
    tag: 'DEFESA',
    accent: '#818cf8',
    apply: (s) => {
      s.orbitalCount += 2;
    },
  },
  {
    id: 'death_explosion',
    name: 'Ruptura de Almas',
    description: 'Inimigos derrotados explodem causando dano em área.',
    rarity: 'rare',
    tag: 'ÁREA',
    accent: '#fb923c',
    apply: (s) => {
      s.deathExplosion += 75;
    },
  },
  {
    id: 'plague',
    name: 'Praga da Meia-Noite',
    description: 'Todos os inimigos sofrem 6% da vida máxima em dano por segundo.',
    rarity: 'legendary',
    tag: 'MALDIÇÃO',
    accent: '#4ade80',
    maxStacks: 3,
    apply: (s) => {
      s.plaguePercent += 0.06;
    },
  },
  {
    id: 'crit_eye',
    name: 'Olho Crítico',
    description: '+15% chance de crítico e +0.5x multiplicador crítico.',
    rarity: 'common',
    tag: 'CRÍTICO',
    accent: '#facc15',
    apply: (s) => {
      s.critChance = Math.min(0.95, s.critChance + 0.15);
      s.critMultiplier += 0.5;
    },
  },
  {
    id: 'wings_card',
    name: 'Asas do Serafim',
    description: '+3 saltos no ar e +15% velocidade de movimento.',
    rarity: 'common',
    tag: 'MOBILIDADE',
    accent: '#67e8f9',
    apply: (s) => {
      s.maxAirJumps += 3;
      s.moveSpeed *= 1.15;
    },
  },
  {
    id: 'giant_orbs',
    name: 'Esferas Colunares',
    description: '+35% tamanho dos projéteis e +20% de dano.',
    rarity: 'common',
    tag: 'TAMANHO',
    accent: '#f472b6',
    apply: (s) => {
      s.projectileSize *= 1.35;
      s.damage *= 1.2;
    },
  },
  {
    id: 'velocity',
    name: 'Vento Cortante',
    description: '+35% velocidade dos projéteis e +12% cadência.',
    rarity: 'common',
    tag: 'VELOCIDADE',
    accent: '#93c5fd',
    apply: (s) => {
      s.projectileSpeed *= 1.35;
      s.fireRate *= 1.12;
    },
  },
  {
    id: 'vitality_card',
    name: 'Cálice Carmesim',
    description: '+40 Vida Máxima e cura 40 de vida imediatamente.',
    rarity: 'common',
    tag: 'VIDA',
    accent: '#ef4444',
    apply: (s, p) => {
      s.maxHp += 40;
      p.maxHp = s.maxHp;
      p.hp = Math.min(p.maxHp, p.hp + 40);
    },
  },
  {
    id: 'vampirism',
    name: 'Sede Espectral',
    description: '10% de chance de curar 2 HP ao abater um inimigo.',
    rarity: 'rare',
    tag: 'SUSTENTO',
    accent: '#e11d48',
    apply: (s) => {
      s.vampirismChance = Math.min(0.6, s.vampirismChance + 0.1);
    },
  },
  {
    id: 'berserk',
    name: 'Fúria do Abismo',
    description: 'Ganha até +80% de cadência de tiro quanto menor for sua vida.',
    rarity: 'rare',
    tag: 'FÚRIA',
    accent: '#f97316',
    apply: (s) => {
      s.berserkFactor += 0.8;
    },
  },
  {
    id: 'magnet_card',
    name: 'Vórtice de Almas',
    description: '+110px de alcance de coleta e +15% velocidade de movimento.',
    rarity: 'common',
    tag: 'UTILIDADE',
    accent: '#2dd4bf',
    apply: (s) => {
      s.magnetRange += 110;
      s.moveSpeed *= 1.15;
    },
  },
];

export function rollDraftCards(
  count: number,
  ownedStacks: Record<string, number>
): CardDefinition[] {
  const pool = CARD_CATALOG.filter((card) => {
    if (!card.maxStacks) return true;
    return (ownedStacks[card.id] ?? 0) < card.maxStacks;
  });

  const weights: Record<CardDefinition['rarity'], number> = {
    common: 50,
    rare: 30,
    epic: 15,
    legendary: 7,
  };

  const chosen: CardDefinition[] = [];
  const available = [...pool];

  while (chosen.length < count && available.length > 0) {
    let totalWeight = 0;
    for (const c of available) totalWeight += weights[c.rarity];
    let r = Math.random() * totalWeight;
    let pickIdx = 0;
    for (let i = 0; i < available.length; i++) {
      r -= weights[available[i].rarity];
      if (r <= 0) {
        pickIdx = i;
        break;
      }
    }
    chosen.push(available[pickIdx]);
    available.splice(pickIdx, 1);
  }

  return chosen;
}
