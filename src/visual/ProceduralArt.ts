import { VisualSlotId } from '../core/types';

export type BuiltinPackId = 'arcane-vector' | 'retro-pixel' | 'ink-sketch';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: Record<string, string>,
  scale: number
): void {
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

export function generateBuiltinSlotCanvas(
  packId: BuiltinPackId,
  slot: VisualSlotId
): HTMLCanvasElement {
  if (packId === 'retro-pixel') {
    return generatePixelArtCanvas(slot);
  }
  if (packId === 'ink-sketch') {
    return generateInkCanvas(slot);
  }
  return generateArcaneVectorCanvas(slot);
}

function generateArcaneVectorCanvas(slot: VisualSlotId): HTMLCanvasElement {
  if (slot === 'arena.background') {
    const [c, ctx] = makeCanvas(640, 360);
    ctx.clearRect(0, 0, 640, 360);
    // Subtle arcane moon and sigil rings
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(320, 145, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(320, 145, 130, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(320 + Math.cos(a) * 92, 145 + Math.sin(a) * 92);
      ctx.lineTo(320 + Math.cos(a + Math.PI / 3) * 92, 145 + Math.sin(a + Math.PI / 3) * 92);
      ctx.stroke();
    }
    return c;
  }

  if (slot === 'arena.ground' || slot === 'arena.platform') {
    const [c, ctx] = makeCanvas(128, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = 0; x < 128; x += 32) {
      ctx.fillRect(x, 6, 2, 26);
    }
    return c;
  }

  const [c, ctx] = makeCanvas(96, 96);
  const cx = 48;
  const cy = 48;

  switch (slot) {
    case 'player.body': {
      // Wizard cloak + pointed hat
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 17, cy + 22);
      ctx.lineTo(cx - 17, cy + 22);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 11, 0, Math.PI * 2);
      ctx.fill();

      // Hat brim + cone
      ctx.beginPath();
      ctx.ellipse(cx, cy - 16, 19, 5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 16);
      ctx.lineTo(cx + 4, cy - 42);
      ctx.lineTo(cx + 12, cy - 16);
      ctx.closePath();
      ctx.fill();

      // Glowing eyes
      ctx.fillStyle = '#09091a';
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 9, 2.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'player.wings': {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 6, cy);
        ctx.quadraticCurveTo(cx + dir * 38, cy - 28, cx + dir * 32, cy + 6);
        ctx.quadraticCurveTo(cx + dir * 20, cy + 16, cx + dir * 6, cy + 6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'player.staff': {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy);
      ctx.lineTo(cx + 24, cy);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 28, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'projectile.player':
    case 'projectile.enemy': {
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'enemy.chaser': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 24, cy - 6);
      ctx.lineTo(cx + 10, cy + 16);
      ctx.lineTo(cx - 10, cy + 16);
      ctx.lineTo(cx - 24, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09091a';
      ctx.fillRect(cx - 8, cy - 4, 5, 5);
      ctx.fillRect(cx + 3, cy - 4, 5, 5);
      break;
    }
    case 'enemy.shooter': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09091a';
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 2, cy - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'enemy.radial': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 24 : 13;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09091a';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'enemy.tank': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx - 24, cy - 24, 48, 48, 8);
      ctx.fill();
      ctx.fillStyle = '#09091a';
      ctx.fillRect(cx - 14, cy - 8, 10, 8);
      ctx.fillRect(cx + 4, cy - 8, 10, 8);
      break;
    }
    case 'enemy.bomber': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
        ctx.lineTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
        ctx.stroke();
      }
      break;
    }
    case 'enemy.boss': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      // Horns / Crown
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 18);
      ctx.lineTo(cx - 38, cy - 42);
      ctx.lineTo(cx - 12, cy - 30);
      ctx.lineTo(cx, cy - 46);
      ctx.lineTo(cx + 12, cy - 30);
      ctx.lineTo(cx + 38, cy - 42);
      ctx.lineTo(cx + 28, cy - 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09091a';
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 4, 6, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pickup.soul': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 10, cy);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'pickup.heart': {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 3, 7, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy - 3, 7, 0, Math.PI * 2);
      ctx.moveTo(cx - 13, cy - 1);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx + 13, cy - 1);
      ctx.fill();
      break;
    }
  }

  return c;
}

function generatePixelArtCanvas(slot: VisualSlotId): HTMLCanvasElement {
  if (slot === 'arena.background') {
    const [c, ctx] = makeCanvas(160, 90);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 8; x < 160; x += 24) {
      ctx.fillRect(x, 12 + ((x * 7) % 30), 2, 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(120, 14, 16, 16);
    return c;
  }
  if (slot === 'arena.ground' || slot === 'arena.platform') {
    const [c, ctx] = makeCanvas(32, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 32, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < 32; x += 8) {
      ctx.fillRect(x, 2, 2, 6);
    }
    return c;
  }

  const [c, ctx] = makeCanvas(64, 64);
  const scale = 4;
  const pal = { w: '#ffffff', d: '#0b0b18', g: '#cbd5e1', r: '#fb7185' };

  switch (slot) {
    case 'player.body':
      drawPixelGrid(
        ctx,
        [
          '.......ww.......',
          '......wwww......',
          '.....wwwwww.....',
          '....wwwwwwww....',
          '..wwwwwwwwwwww..',
          '....wwwddwww....',
          '....wwwwwwww....',
          '.....wwwwww.....',
          '....wwwwwwww....',
          '...wwwwwwwwww...',
          '...wwwwwwwwww...',
          '..wwwwwwwwwwww..',
          '..wwwwwwwwwwww..',
          '....www..www....',
          '....ww....ww....',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'player.wings':
      drawPixelGrid(
        ctx,
        [
          '................',
          '.www........www.',
          'wwwwww....wwwwww',
          'wwwwwww..wwwwwww',
          '.wwwwww..wwwwww.',
          '..wwwww..wwwww..',
          '...www....www...',
          '................',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'player.staff':
      drawPixelGrid(
        ctx,
        [
          '................',
          '..........www...',
          '.........wwwww..',
          '..wwwwwwwwwwww..',
          '.........wwwww..',
          '..........www...',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'projectile.player':
    case 'projectile.enemy':
      drawPixelGrid(
        ctx,
        [
          '................',
          '.....wwwwww.....',
          '...wwwwwwwwww...',
          '..wwwwwwwwwwww..',
          '..wwwwwwwwwwww..',
          '...wwwwwwwwww...',
          '.....wwwwww.....',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.chaser':
      drawPixelGrid(
        ctx,
        [
          '.ww..........ww.',
          'wwww..wwww..wwww',
          'wwwwwwwwwwwwwwww',
          '.wwwwwdwwdwwwww.',
          '..wwwwwwwwwwww..',
          '....wwwwwwww....',
          '.....ww..ww.....',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.shooter':
      drawPixelGrid(
        ctx,
        [
          '....wwwwwwww....',
          '..wwwwwwwwwwww..',
          '.wwwwwwddwwwwww.',
          '.wwwwwddddwwwww.',
          '.wwwwwwddwwwwww.',
          '..wwwwwwwwwwww..',
          '....wwwwwwww....',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.radial':
      drawPixelGrid(
        ctx,
        [
          '......wwww......',
          '..ww..wwww..ww..',
          '.wwwwwwwwwwwwww.',
          '..wwwwddddwwww..',
          '.wwwwwwwwwwwwww.',
          '..ww..wwww..ww..',
          '......wwww......',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.tank':
      drawPixelGrid(
        ctx,
        [
          '..wwwwwwwwwwww..',
          '.wwwwwwwwwwwwww.',
          '.wwwdddwwdddwww.',
          '.wwwwwwwwwwwwww.',
          '.wwwwddddddwwww.',
          '.wwwwwwwwwwwwww.',
          '..wwwwwwwwwwww..',
          '..www......www..',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.bomber':
      drawPixelGrid(
        ctx,
        [
          '..w...wwww...w..',
          '...wwwwwwwwww...',
          '..wwwwddddwwww..',
          '.wwwwwwwwwwwwww.',
          '..wwwwwwwwwwww..',
          '...wwwwwwwwww...',
          '..w...wwww...w..',
          '................',
        ],
        pal,
        scale
      );
      break;
    case 'enemy.boss':
      drawPixelGrid(
        ctx,
        [
          '.ww....ww....ww.',
          '.www..wwww..www.',
          '..wwwwwwwwwwww..',
          '.wwwwwwwwwwwwww.',
          '.wwwdddwwdddwww.',
          '.wwwwwwwwwwwwww.',
          '..wwwddddddwww..',
          '...wwwwwwwwww...',
        ],
        pal,
        scale
      );
      break;
    case 'pickup.soul':
      drawPixelGrid(
        ctx,
        [
          '......ww......',
          '.....wwww.....',
          '....wwwwww....',
          '...wwwwwwww...',
          '....wwwwww....',
          '.....wwww.....',
          '......ww......',
        ],
        pal,
        scale
      );
      break;
    case 'pickup.heart':
      drawPixelGrid(
        ctx,
        [
          '..rrr....rrr..',
          '.rrrrr..rrrrr.',
          '.rrrrrrrrrrrr.',
          '..rrrrrrrrrr..',
          '...rrrrrrrr...',
          '.....rrrr.....',
          '......rr......',
        ],
        pal,
        scale
      );
      break;
  }
  return c;
}

function generateInkCanvas(slot: VisualSlotId): HTMLCanvasElement {
  const base = generateArcaneVectorCanvas(slot);
  if (slot === 'arena.background' || slot === 'arena.ground' || slot === 'arena.platform') {
    return base;
  }
  const [c, ctx] = makeCanvas(base.width, base.height);
  ctx.drawImage(base, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, base.width - 4, base.height - 4);
  return c;
}
