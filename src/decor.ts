// DECORATION LAYER (v0.4.0)
// Props are pure scenery: they never collide and never hurt. Each prop sits on a "base point"
// (x, y = the ground it stands on) and is drawn either BEHIND the player ('back') or IN FRONT ('front').
// Everything is drawn with tiny fillRects in our astral palette (no image files), so it stays crisp and light.
import type {LevelData} from './levels';

export type DecorKind =
  | 'pillar' | 'flora' | 'banner' | 'lantern' | 'sign'
  | 'crystal' | 'vines' | 'mushroom' | 'rock' | 'tuft';

export interface DecorDef {
  kind: DecorKind;
  x: number;
  y: number; // ground (or ceiling, for vines) the prop is attached to
  layer: 'back' | 'front';
  /** Height for pillars / length for vines. */
  h?: number;
  /** Small variation number so props are not all identical. */
  v?: number;
  /** For signs: which symbol to show. */
  sym?: 'arrow' | 'hint' | 'skull' | 'wind';
}

const STONE = '#241A45';
const STONE_HI = '#39286E';
const STONE_LO = '#150F2E';
const VIOLET = '#5B2A9D';
const VIOLET_HI = '#A355F5';
const EMERALD = '#2CE88A';
const EMERALD_DK = '#188054';
const MINT = '#A8FFD2';
const CYAN = '#E0F7FF';
const PINK = '#FF4F93';

const px = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

const glow = (c: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, a: number) => {
  c.save();
  c.globalAlpha = a;
  c.fillStyle = color;
  c.beginPath();
  c.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
  c.fill();
  c.restore();
};

export function drawDecor(c: CanvasRenderingContext2D, d: DecorDef, t: number): void {
  const x = d.x;
  const y = d.y;
  const v = d.v ?? 0;
  switch (d.kind) {
    case 'pillar': {
      // Ruined column: a stone shaft with a broken, jagged top and a little moss
      const h = d.h ?? 40;
      px(c, STONE, x - 6, y - h, 12, h);
      px(c, STONE_HI, x - 6, y - h, 2, h);
      px(c, STONE_LO, x + 4, y - h, 2, h);
      for (let i = 0; i < 12; i += 4) px(c, STONE_LO, x - 6 + i, y - h - ((i / 4 + v) % 3), 4, 3); // jagged break
      px(c, STONE_HI, x - 8, y - 4, 16, 4); // base
      px(c, STONE_LO, x - 8, y - 1, 16, 1);
      px(c, STONE_LO, x - 2, y - h + 8, 1, 6);
      px(c, STONE_LO, x + 1, y - h + 16, 1, 5);
      px(c, EMERALD_DK, x - 6, y - h + 10, 2, 2);
      px(c, EMERALD_DK, x - 5, y - 8, 3, 2);
      break;
    }
    case 'flora': {
      // Glowing night-flora: three stalks with soft pulsing bulbs
      for (let i = 0; i < 3; i++) {
        const sway = Math.round(Math.sin(t * 1.6 + i * 1.7 + v) * 1.2);
        const hh = 8 + ((i + v) % 3) * 4;
        const bx = x + (i - 1) * 5;
        for (let k = 0; k < hh; k += 2) px(c, EMERALD_DK, bx + Math.round((sway * k) / hh), y - k, 1, 2);
        const pulse = 0.25 + 0.2 * Math.sin(t * 2.2 + i * 2 + v);
        glow(c, MINT, bx + sway, y - hh, 5, pulse);
        px(c, MINT, bx + sway - 1, y - hh - 1, 3, 3);
        px(c, CYAN, bx + sway, y - hh, 1, 1);
      }
      break;
    }
    case 'banner': {
      // A tattered wind banner on a pole; the cloth ripples
      px(c, STONE_HI, x, y - 34, 2, 34);
      px(c, VIOLET_HI, x - 1, y - 35, 4, 2);
      for (let i = 0; i < 12; i++) {
        const wave = Math.round(Math.sin(t * 4 + i * 0.7 + v) * (1 + i * 0.12));
        px(c, i % 4 < 2 ? VIOLET : EMERALD_DK, x + 2 + i, y - 32 + wave, 1, 12 - (i > 8 ? i - 8 : 0));
      }
      px(c, MINT, x + 6, y - 26 + Math.round(Math.sin(t * 4 + 4.2 + v)), 2, 2);
      break;
    }
    case 'lantern': {
      // Hanging star-lantern on a short post
      px(c, STONE_HI, x, y - 24, 2, 24);
      px(c, STONE_HI, x, y - 24, 8, 2);
      px(c, STONE_HI, x + 7, y - 24, 1, 4);
      const fl = 0.35 + 0.15 * Math.sin(t * 5 + v);
      glow(c, CYAN, x + 7, y - 17, 14, fl * 0.5);
      glow(c, MINT, x + 7, y - 17, 7, fl);
      px(c, STONE, x + 5, y - 20, 5, 1);
      px(c, CYAN, x + 6, y - 19, 3, 4);
      px(c, STONE, x + 5, y - 15, 5, 1);
      break;
    }
    case 'sign': {
      // A carved stone signpost with a symbol: arrow, hint "?", skull (danger) or wind swirl
      px(c, STONE_HI, x, y - 18, 2, 18);
      px(c, STONE, x - 7, y - 26, 16, 10);
      px(c, STONE_HI, x - 7, y - 26, 16, 1);
      px(c, STONE_LO, x - 7, y - 17, 16, 1);
      const sx = x - 3;
      const sy = y - 24;
      const sym = d.sym ?? 'arrow';
      if (sym === 'arrow') {
        px(c, MINT, sx, sy + 3, 7, 1);
        px(c, MINT, sx + 4, sy + 1, 1, 5);
        px(c, MINT, sx + 5, sy + 2, 1, 3);
      } else if (sym === 'hint') {
        px(c, VIOLET_HI, sx + 1, sy, 5, 1);
        px(c, VIOLET_HI, sx + 5, sy + 1, 1, 2);
        px(c, VIOLET_HI, sx + 3, sy + 3, 2, 1);
        px(c, VIOLET_HI, sx + 3, sy + 4, 1, 1);
        px(c, VIOLET_HI, sx + 3, sy + 6, 1, 1);
      } else if (sym === 'skull') {
        px(c, PINK, sx + 1, sy, 5, 4);
        px(c, STONE, sx + 2, sy + 1, 1, 1);
        px(c, STONE, sx + 4, sy + 1, 1, 1);
        px(c, PINK, sx + 2, sy + 4, 3, 2);
        px(c, STONE, sx + 3, sy + 4, 1, 1);
      } else {
        px(c, EMERALD, sx, sy + 1, 6, 1);
        px(c, EMERALD, sx + 4, sy + 2, 2, 1);
        px(c, EMERALD, sx + 1, sy + 4, 6, 1);
        px(c, EMERALD, sx, sy + 5, 2, 1);
      }
      break;
    }
    case 'crystal': {
      // A little cluster of unlit crystals (just scenery, they do nothing)
      const hs = [14, 9, 11];
      for (let i = 0; i < 3; i++) {
        const cx = x + (i - 1) * 5;
        const hh = hs[(i + v) % 3];
        px(c, VIOLET, cx - 2, y - hh + 3, 4, hh - 3);
        px(c, VIOLET_HI, cx - 1, y - hh + 1, 2, 3);
        px(c, VIOLET_HI, cx - 2, y - hh + 4, 1, hh - 6);
        px(c, STONE_LO, cx + 1, y - hh + 4, 1, hh - 4);
      }
      const tw = Math.sin(t * 3 + v) > 0.9 ? 1 : 0;
      if (tw) px(c, CYAN, x, y - 12, 1, 1);
      break;
    }
    case 'vines': {
      // Hanging moss and vines that gently sway
      const len = d.h ?? 14;
      for (let k = 0; k < len; k++) {
        const sway = Math.round(Math.sin(t * 1.4 + k * 0.25 + v) * (k / len) * 2);
        px(c, k % 5 === 4 ? EMERALD : EMERALD_DK, x + sway, y + k, 1, 1);
        if (k % 6 === 3) px(c, EMERALD, x + sway + (k % 12 === 3 ? 1 : -1), y + k, 1, 1);
      }
      px(c, MINT, x + Math.round(Math.sin(t * 1.4 + len * 0.25 + v) * 2), y + len, 1, 1);
      break;
    }
    case 'mushroom': {
      const hh = 5 + (v % 3) * 2;
      px(c, STONE_HI, x - 1, y - hh, 2, hh);
      px(c, VIOLET, x - 4, y - hh - 2, 8, 3);
      px(c, VIOLET_HI, x - 3, y - hh - 3, 6, 1);
      px(c, CYAN, x - 2, y - hh - 2, 1, 1);
      px(c, CYAN, x + 1, y - hh - 1, 1, 1);
      glow(c, VIOLET_HI, x, y - hh - 1, 7, 0.1 + 0.05 * Math.sin(t * 2 + v));
      break;
    }
    case 'rock': {
      const w = 6 + (v % 3) * 2;
      px(c, STONE_HI, x - w / 2, y - 4, w, 4);
      px(c, STONE_HI, x - w / 2 + 1, y - 6, w - 3, 2);
      px(c, STONE_LO, x - w / 2, y - 1, w, 1);
      px(c, EMERALD_DK, x - w / 2 + 1, y - 6, 2, 1);
      break;
    }
    case 'tuft': {
      for (let i = 0; i < 5; i++) {
        const sway = Math.round(Math.sin(t * 2.4 + i + v) * 1);
        const hh = 3 + ((i * 3 + v) % 4);
        px(c, i % 2 ? EMERALD : EMERALD_DK, x + i * 2 - 4 + sway, y - hh, 1, hh);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// AUTO-DRESSING: scatter props over a level's platforms (seeded, so it is the same every time).
// Levels may also list hand-placed props in `decor`; these are added on top.
// ---------------------------------------------------------------------------
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function autoDecor(lvl: LevelData): DecorDef[] {
  const r = rng(lvl.index * 17 + 3);
  const out: DecorDef[] = [];
  const boss = !!lvl.boss;
  let placedFirstSign = false;
  for (const p of lvl.platforms) {
    if (p.move || p.crumble || p.hidden || p.harmonic || p.id.indexOf('bed') >= 0 || p.id.indexOf('floor') >= 0 && !boss) continue;
    if (p.w < 30) continue;
    const floating = p.h <= 20;
    const top = p.y;
    // grass tufts / rocks along the top edge (in front of the player)
    for (let x = p.x + 6; x < p.x + p.w - 6; x += 12 + Math.floor(r() * 14)) {
      const roll = r();
      if (roll < 0.55) out.push({kind: 'tuft', x, y: top, layer: 'front', v: Math.floor(r() * 5)});
      else if (roll < 0.7) out.push({kind: 'rock', x, y: top, layer: 'back', v: Math.floor(r() * 5)});
      else if (roll < 0.82) out.push({kind: 'mushroom', x, y: top, layer: 'back', v: Math.floor(r() * 5)});
      else if (roll < 0.94) out.push({kind: 'flora', x, y: top, layer: 'back', v: Math.floor(r() * 5)});
      else out.push({kind: 'crystal', x, y: top, layer: 'back', v: Math.floor(r() * 5)});
    }
    // hanging vines under floating islands
    if (floating && p.w >= 40) {
      const n = 1 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        out.push({kind: 'vines', x: p.x + 6 + r() * (p.w - 12), y: p.y + p.h, layer: 'front', h: 8 + Math.floor(r() * 18), v: Math.floor(r() * 9)});
      }
    }
    // ruined pillars on wide ground
    if (!boss && !floating && p.w >= 90 && r() < 0.7) {
      out.push({kind: 'pillar', x: p.x + p.w * (0.25 + r() * 0.5), y: top, layer: 'back', h: 26 + Math.floor(r() * 36), v: Math.floor(r() * 5)});
    }
    // a friendly arrow sign on the very first ledge
    if (!placedFirstSign && p.x <= lvl.spawn.x && p.x + p.w > lvl.spawn.x + 30) {
      placedFirstSign = true;
      out.push({kind: 'sign', x: Math.min(p.x + p.w - 14, lvl.spawn.x + 46), y: top, layer: 'back', sym: lvl.index >= 8 ? 'hint' : 'arrow'});
    }
  }
  // danger signs just before thorn pits
  for (const hz of lvl.hazards) {
    const host = lvl.platforms.find((p) => !p.move && hz.x - 10 > p.x && hz.x - 10 < p.x + p.w && p.y < hz.y && p.id.indexOf('bed') < 0);
    if (host) out.push({kind: 'sign', x: hz.x - 10, y: host.y, layer: 'back', sym: 'skull'});
  }
  // lanterns by checkpoints, banners at the start and goal
  for (const cp of lvl.checkpoints) out.push({kind: 'lantern', x: cp.x + 12, y: cp.y, layer: 'back', v: cp.x});
  out.push({kind: 'banner', x: lvl.goal.x - 34, y: lvl.goal.y, layer: 'back', v: 1});
  out.push({kind: 'banner', x: lvl.goal.x + 30, y: lvl.goal.y, layer: 'back', v: 2});
  // wind symbol sign next to wind tunnels' bottoms
  for (const wt of lvl.windTunnels) {
    const host = lvl.platforms.find((p) => !p.move && wt.x + wt.w / 2 > p.x && wt.x + wt.w / 2 < p.x + p.w && Math.abs(p.y - (wt.y + wt.h)) < 6);
    if (host && wt.w >= 30 && r() < 0.6) out.push({kind: 'sign', x: wt.x + wt.w - 6, y: host.y, layer: 'back', sym: 'wind'});
  }
  return out;
}
