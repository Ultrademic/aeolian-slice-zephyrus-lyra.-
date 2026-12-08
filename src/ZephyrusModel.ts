import type {SpriteActionConfig, SpriteAnimationState} from './SpriteRenderer';
import {
  ZEPH1_STAND_48,
  ZEPH2_STRIDE_48,
  ZEPH_PALETTE,
} from './ZephyrusSpriteData';

/**
 * Native 1:1 (54x54) 16-bit character model fusing the refined head/face/hair
 * from the user's new sprite (`ZEPH1_STAND_48` / `ZEPH2_STRIDE_48`) with the
 * full articulated high-collar emerald body, split coat tails, cuffed boots,
 * and expressive 8-action animations.
 */

const FRAME_SIZE = 54;

const PAL = {
  ink: '#070E14',
  cloakDeep: '#07241B',
  cloakDark: '#0D4331',
  cloakMid: '#1D8458',
  emerald: '#2CE88A',
  mint: '#B8FFE0',
  cyan: '#E0F7FF',
  // Warm parchment skin tones matched seamlessly to the new Zephyrus face
  skinLight: '#E8D89E',
  skinMid: '#B9AB75',
  skinShade: '#80703E',
  bootDark: '#121A2C',
  bootTrim: '#263854',
  beltDark: '#0E3328',
  hurtBright: '#FF4F93',
  hurtDark: '#541236',
} as const;

export const ZEPHYRUS_MODEL_CONFIG: Record<string, SpriteActionConfig> = {
  idle: {imageUrl: 'zephyrus_idle', totalFrames: 8, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 7, loop: true},
  run: {imageUrl: 'zephyrus_run', totalFrames: 8, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 14, loop: true},
  jump: {imageUrl: 'zephyrus_jump', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 12, loop: false},
  fall: {imageUrl: 'zephyrus_fall', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 10, loop: true},
  glide: {imageUrl: 'zephyrus_glide', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 12, loop: true},
  dash: {imageUrl: 'zephyrus_dash', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 18, loop: true},
  attack: {imageUrl: 'zephyrus_dash', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 18, loop: true},
  slash: {imageUrl: 'zephyrus_slash', totalFrames: 5, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 22, loop: false},
  hurt: {imageUrl: 'zephyrus_hurt', totalFrames: 4, frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE, fps: 12, loop: false},
};

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const rgbaCache = new Map<string, Rgba>();
function hexToRgba(hex: string): Rgba {
  let c = rgbaCache.get(hex);
  if (c) return c;
  const h = hex.replace('#', '');
  c = {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
    a: 255,
  };
  rgbaCache.set(hex, c);
  return c;
}

class PixelFrame {
  readonly w = FRAME_SIZE;
  readonly h = FRAME_SIZE;
  private buf = new Uint8ClampedArray(FRAME_SIZE * FRAME_SIZE * 4);

  plot(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || ix >= this.w - 1 || iy < 1 || iy >= this.h - 1) return;
    const c = hexToRgba(color);
    const idx = (iy * this.w + ix) * 4;
    this.buf[idx] = c.r;
    this.buf[idx + 1] = c.g;
    this.buf[idx + 2] = c.b;
    this.buf[idx + 3] = 255;
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        this.plot(x0 + dx, y0 + dy, color);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const off = Math.floor((thickness - 1) / 2);
    while (true) {
      if (thickness <= 1) this.plot(ix0, iy0, color);
      else this.rect(ix0 - off, iy0 - off, thickness, thickness, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  tri(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    color: string,
  ): void {
    const minX = Math.floor(Math.min(ax, bx, cx));
    const maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy));
    const maxY = Math.ceil(Math.max(ay, by, cy));
    const edge = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
      (rx - px) * (qy - py) - (ry - py) * (qx - px);
    const area = edge(ax, ay, bx, by, cx, cy);
    if (Math.abs(area) < 0.01) return;
    const s = area > 0 ? 1 : -1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        if (
          edge(ax, ay, bx, by, px, py) * s >= 0 &&
          edge(bx, by, cx, cy, px, py) * s >= 0 &&
          edge(cx, cy, ax, ay, px, py) * s >= 0
        ) {
          this.plot(x, y, color);
        }
      }
    }
  }

  quad(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
    color: string,
  ): void {
    this.tri(ax, ay, bx, by, cx, cy, color);
    this.tri(ax, ay, cx, cy, dx, dy, color);
  }

  /**
   * Mounts the sculpted head, face, and flowing hair crown from the new
   * 48x48 sprite (`ZEPH1_STAND_48` or `ZEPH2_STRIDE_48`) directly onto our
   * articulated character body, with dynamic wind-tail offset & blink support.
   */
  blitHeadFromSprite(
    grid: readonly string[],
    headX: number,
    headY: number,
    _hairLift: number,
    _hairStream: number,
    blink?: boolean,
    isFrontIdle?: boolean,
  ): void {
    // Anchor center of the 48x48 head (around sx=27, sy=6) at (headX, headY)
    const ox = Math.round(headX - 27);
    const oy = Math.round(headY - 6);
    for (let sy = 0; sy <= 13; sy++) {
      const row = grid[sy];
      for (let sx = 14; sx <= 34; sx++) {
        const ch = row[sx];
        if (ch === '.') continue;
        // Trim cloak-top shoulder pixels at sy >= 10 so the vibrant high collar blends cleanly
        if (!isFrontIdle && sy === 9 && sx >= 30) continue;
        if (sy >= 10 && sx >= 26) continue;
        if (sy >= 11 && sx >= 24) continue;
        if (sy >= 12 && sx >= 21) continue;
        if (sy === 13 && sx >= 19) continue;

        let hex = ZEPH_PALETTE[ch];
        if (!hex) continue;
        const c = hexToRgba(hex);
        const isDarkOutline = c.r < 22 && c.g < 26 && c.b < 30;
        if (isDarkOutline && sy >= 9 && sx >= 22) continue;

        // Gentle eye blink overlay
        if (blink) {
          if (isFrontIdle && sy === 5 && (sx === 28 || sx === 29)) {
            hex = PAL.skinShade;
          } else if (!isFrontIdle && sy === 6 && (sx === 28 || sx === 29)) {
            hex = PAL.skinShade;
          }
        }

        this.plot(ox + sx, oy + sy, hex);
      }
    }
  }

  finalizeCanvas(outlineHex: string = PAL.ink): HTMLCanvasElement {
    const out = new Uint8ClampedArray(this.buf);
    const ink = hexToRgba(outlineHex);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const idx = (y * this.w + x) * 4;
        if (this.buf[idx + 3] > 0) continue;
        const hasNeighbor =
          (x > 0 && this.buf[(y * this.w + (x - 1)) * 4 + 3] > 0) ||
          (x < this.w - 1 && this.buf[(y * this.w + (x + 1)) * 4 + 3] > 0) ||
          (y > 0 && this.buf[((y - 1) * this.w + x) * 4 + 3] > 0) ||
          (y < this.h - 1 && this.buf[((y + 1) * this.w + x) * 4 + 3] > 0);
        if (hasNeighbor) {
          out[idx] = ink.r;
          out[idx + 1] = ink.g;
          out[idx + 2] = ink.b;
          out[idx + 3] = 255;
        }
      }
    }
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.putImageData(new ImageData(out, this.w, this.h), 0, 0);
    return c;
  }
}

interface Pose {
  hipX: number;
  hipY: number;
  leanX: number;
  headTiltY: number;
  backKneeX: number;
  backKneeY: number;
  backFootX: number;
  backFootY: number;
  frontKneeX: number;
  frontKneeY: number;
  frontFootX: number;
  frontFootY: number;
  backElbowX: number;
  backElbowY: number;
  backHandX: number;
  backHandY: number;
  frontElbowX: number;
  frontElbowY: number;
  frontHandX: number;
  frontHandY: number;
  cloakBackSpread: number;
  cloakLift: number;
  hairLift: number;
  hairStream: number;
  useIdleFace?: boolean;
  blink?: boolean;
  hurt?: boolean;
  dashGlow?: boolean;
  blade?: {tipX: number; tipY: number; phase: number};
}

function drawLimbLeg(
  f: PixelFrame,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  footX: number,
  footY: number,
  isFront: boolean,
): void {
  const pantCol = isFront ? PAL.cloakDark : PAL.cloakDeep;
  const pantHi = isFront ? PAL.cloakMid : PAL.cloakDark;
  const bootMain = isFront ? PAL.bootTrim : PAL.bootDark;
  const bootSole = PAL.bootDark;

  f.line(hipX, hipY, kneeX, kneeY, pantCol, 3);
  f.line(kneeX, kneeY, footX, footY - 3, pantCol, 3);
  if (isFront) {
    f.line(hipX + 1, hipY, kneeX + 1, kneeY, pantHi, 1);
    f.line(kneeX + 1, kneeY, footX + 1, footY - 4, pantHi, 1);
  }

  f.rect(footX - 1, footY - 4, 3, 1, isFront ? PAL.emerald : PAL.cloakMid);
  f.rect(footX - 1, footY - 3, 4, 3, bootMain);
  f.rect(footX + 1, footY - 2, 3, 2, bootSole);
  if (isFront) {
    f.plot(footX + 3, footY - 2, PAL.mint);
  }
}

function drawArm(
  f: PixelFrame,
  shX: number,
  shY: number,
  elX: number,
  elY: number,
  handX: number,
  handY: number,
  isFront: boolean,
): void {
  const sleeve = isFront ? PAL.cloakMid : PAL.cloakDark;
  const sleeveEdge = isFront ? PAL.emerald : PAL.cloakMid;
  const trim = isFront ? PAL.mint : PAL.emerald;
  const hand = isFront ? PAL.skinLight : PAL.skinMid;

  f.line(shX, shY, elX, elY, sleeve, 2);
  f.quad(
    elX - 1,
    elY - 1,
    handX - 1,
    handY - 2,
    handX,
    handY + 1,
    elX + 1,
    elY + 1,
    sleeve,
  );
  if (isFront) {
    f.line(shX, shY - 1, elX, elY - 1, sleeveEdge, 1);
  }
  f.line(handX - 1, handY - 1, handX - 1, handY + 1, trim, 1);
  f.rect(handX, handY - 1, 2, 2, hand);
}

function renderPose(p: Pose): HTMLCanvasElement {
  const f = new PixelFrame();
  const shX = p.hipX + p.leanX;
  const shY = p.hipY - 14;
  const headX = shX + Math.round(p.leanX * 0.25) + 1;
  const headY = shY - 7 + p.headTiltY;

  // 1. Back Arm & Back Leg
  drawArm(
    f,
    shX + 2,
    shY + 3,
    p.backElbowX,
    p.backElbowY,
    p.backHandX,
    p.backHandY,
    false,
  );
  drawLimbLeg(
    f,
    p.hipX + 1,
    p.hipY + 1,
    p.backKneeX,
    p.backKneeY,
    p.backFootX,
    p.backFootY,
    false,
  );

  // 2. Inner Coat Shadow Skirt
  f.quad(
    p.hipX - 4,
    p.hipY - 1,
    p.hipX + 4,
    p.hipY - 1,
    p.hipX + 5,
    p.hipY + 11 + p.cloakLift,
    p.hipX - 9 - p.cloakBackSpread,
    p.hipY + 12 + p.cloakLift,
    PAL.cloakDeep,
  );

  // 3. Front Leg
  drawLimbLeg(
    f,
    p.hipX - 1,
    p.hipY + 1,
    p.frontKneeX,
    p.frontKneeY,
    p.frontFootX,
    p.frontFootY,
    true,
  );

  // 4. Torso Tunic + Split Emerald Coat Tails (with crisp mint trim)
  f.quad(
    shX - 5,
    shY + 1,
    shX + 5,
    shY + 1,
    p.hipX + 4,
    p.hipY + 1,
    p.hipX - 4,
    p.hipY + 1,
    PAL.cloakDark,
  );
  f.quad(
    shX - 2,
    shY + 2,
    shX + 4,
    shY + 2,
    p.hipX + 3,
    p.hipY,
    p.hipX - 1,
    p.hipY,
    PAL.cloakMid,
  );
  f.line(shX - 2, shY + 2, p.hipX + 1, p.hipY, PAL.mint, 1);

  // Flowing back swallow-tail coat
  f.quad(
    p.hipX - 4,
    p.hipY,
    p.hipX,
    p.hipY + 1,
    p.hipX - 3 - Math.round(p.cloakBackSpread * 0.4),
    p.hipY + 13 + p.cloakLift,
    p.hipX - 11 - p.cloakBackSpread,
    p.hipY + 11 + p.cloakLift,
    PAL.cloakMid,
  );
  f.line(
    p.hipX - 11 - p.cloakBackSpread,
    p.hipY + 11 + p.cloakLift,
    p.hipX - 3 - Math.round(p.cloakBackSpread * 0.4),
    p.hipY + 13 + p.cloakLift,
    PAL.mint,
    1,
  );

  // Front coat hem flap
  f.quad(
    p.hipX + 1,
    p.hipY,
    p.hipX + 4,
    p.hipY,
    p.hipX + 6,
    p.hipY + 9 + Math.round(p.cloakLift * 0.45),
    p.hipX + 2,
    p.hipY + 10 + Math.round(p.cloakLift * 0.45),
    PAL.emerald,
  );
  f.line(
    p.hipX + 4,
    p.hipY + 1,
    p.hipX + 6,
    p.hipY + 9 + Math.round(p.cloakLift * 0.45),
    PAL.mint,
    1,
  );

  // Sash belt
  f.rect(p.hipX - 4, p.hipY - 1, 8, 2, PAL.beltDark);
  f.rect(p.hipX, p.hipY - 1, 3, 2, PAL.emerald);
  f.plot(p.hipX + 2, p.hipY - 1, PAL.mint);

  // 5. Shaded Neck + Flared Shoulder Mantle & High Collar
  f.rect(headX - 2, headY + 3, 4, 3, PAL.skinMid);
  f.line(headX - 2, headY + 3, headX - 2, headY + 5, PAL.skinShade, 1);

  // Shoulder mantle jutting behind torso
  f.quad(
    shX - 10,
    shY + 3,
    shX - 2,
    shY - 1,
    shX + 1,
    shY + 4,
    shX - 7,
    shY + 5,
    PAL.cloakMid,
  );
  f.line(shX - 10, shY + 3, shX - 3, shY, PAL.cloakDark, 1);
  f.line(shX - 10, shY + 4, shX - 2, shY + 4, PAL.mint, 1);

  // Front upturned collar wing (tucked behind back collar lapel)
  f.quad(
    shX + 1,
    shY + 3,
    shX + 6,
    shY - 1,
    shX + 5,
    shY + 3,
    shX + 1,
    shY + 6,
    PAL.cloakDark,
  );
  f.line(shX + 2, shY + 5, shX + 6, shY - 1, PAL.mint, 1);
  f.line(shX + 2, shY + 4, shX + 5, shY + 1, PAL.cloakMid, 1);

  // 6. Refined Hand-Pixelled Face & Flowing Hair Crown from the new sprite
  f.blitHeadFromSprite(
    p.useIdleFace ? ZEPH1_STAND_48 : ZEPH2_STRIDE_48,
    headX,
    headY,
    p.hairLift,
    p.hairStream,
    p.blink,
    p.useIdleFace,
  );

  // Back high-collar rim sweeping smoothly across throat/chest below chin
  f.quad(
    shX - 8,
    shY - 3,
    shX - 1,
    shY - 2,
    shX + 2,
    shY + 6,
    shX - 5,
    shY + 3,
    PAL.cloakDark,
  );
  f.quad(
    shX - 9,
    shY - 3,
    shX - 4,
    shY - 2,
    shX + 1,
    shY + 6,
    shX - 4,
    shY + 3,
    PAL.cloakMid,
  );
  f.line(shX - 9, shY - 3, shX - 4, shY - 2, PAL.mint, 1);
  f.line(shX - 4, shY - 2, shX + 1, shY + 6, PAL.mint, 1);

  // 7. Wind Blade Weapon & Curved Slash Crescent (when slicing!)
  if (p.blade) {
    if (p.blade.phase === 1) {
      f.line(p.frontHandX - 4, p.frontHandY - 12, p.blade.tipX - 6, p.blade.tipY - 3, PAL.emerald, 1);
      f.line(p.frontHandX - 2, p.frontHandY - 10, p.blade.tipX - 3, p.blade.tipY - 1, PAL.mint, 1);
    } else if (p.blade.phase === 2) {
      f.line(p.frontHandX + 2, p.frontHandY - 12, p.blade.tipX - 2, p.blade.tipY - 5, PAL.emerald, 1);
      f.line(p.blade.tipX - 2, p.blade.tipY - 5, p.blade.tipX - 1, p.blade.tipY - 1, PAL.mint, 1);
    }
    f.line(p.frontHandX, p.frontHandY, p.blade.tipX, p.blade.tipY, PAL.emerald, 2);
    f.line(p.frontHandX + 1, p.frontHandY, p.blade.tipX, p.blade.tipY, PAL.cyan, 1);
    f.plot(p.blade.tipX, p.blade.tipY, PAL.mint);
  }

  // 8. Front Arm
  drawArm(
    f,
    shX - 1,
    shY + 3,
    p.frontElbowX,
    p.frontElbowY,
    p.frontHandX,
    p.frontHandY,
    true,
  );

  // 9. Gale Dash / Surge aerodynamic wind glints
  if (p.dashGlow) {
    f.line(headX - 12, headY, headX - 21, headY, PAL.cyan, 1);
    f.line(p.hipX - 10, p.hipY - 3, p.hipX - 21, p.hipY - 3, PAL.mint, 1);
    f.line(p.hipX - 7, p.hipY + 6, p.hipX - 17, p.hipY + 6, PAL.emerald, 1);
  }

  // 10. Hurt flash accents
  if (p.hurt) {
    f.plot(shX + 5, shY - 3, PAL.hurtBright);
    f.plot(shX - 6, shY + 2, PAL.hurtBright);
  }

  return f.finalizeCanvas(p.hurt ? PAL.hurtDark : PAL.ink);
}

function buildActionSheets(): Record<string, HTMLCanvasElement[]> {
  const idle: HTMLCanvasElement[] = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const bob = i >= 2 && i <= 5 ? 1 : 0;
    idle.push(
      renderPose({
        hipX: 27,
        hipY: 37 + bob,
        leanX: 1,
        headTiltY: 0,
        backKneeX: 29,
        backKneeY: 45,
        backFootX: 30,
        backFootY: 51,
        frontKneeX: 25,
        frontKneeY: 45,
        frontFootX: 24,
        frontFootY: 51,
        backElbowX: 31,
        backElbowY: 31 + bob,
        backHandX: 33,
        backHandY: 36 + bob,
        frontElbowX: 23,
        frontElbowY: 30 + bob,
        frontHandX: 22,
        frontHandY: 35 + bob,
        cloakBackSpread: 2 + Math.round(Math.sin(t) * 1),
        cloakLift: 0,
        hairLift: Math.round(Math.sin(t + 0.6) * 1),
        hairStream: i % 4 === 1 ? 1 : 0,
        useIdleFace: true,
        blink: i === 6,
      }),
    );
  }

  // Full 8-phase athletic run cycle
  const runStride = [
    {fk: [32, 43], ff: [35, 49], bk: [22, 44], bf: [17, 49], fe: [22, 30], fh: [19, 35], be: [31, 28], bh: [36, 29], bob: 0},
    {fk: [30, 45], ff: [31, 51], bk: [24, 44], bf: [19, 49], fe: [24, 31], fh: [24, 36], be: [30, 30], bh: [34, 32], bob: 1},
    {fk: [26, 45], ff: [26, 51], bk: [29, 42], bf: [25, 47], fe: [27, 31], fh: [31, 34], be: [27, 30], bh: [29, 34], bob: 1},
    {fk: [23, 44], ff: [19, 50], bk: [33, 41], bf: [33, 46], fe: [32, 29], fh: [37, 29], be: [23, 30], bh: [20, 35], bob: 0},
    {fk: [21, 44], ff: [17, 48], bk: [32, 42], bf: [35, 48], fe: [32, 28], fh: [36, 27], be: [22, 30], bh: [19, 34], bob: -1},
    {fk: [24, 44], ff: [20, 48], bk: [30, 45], bf: [31, 51], fe: [29, 30], fh: [33, 33], be: [24, 31], bh: [24, 36], bob: 1},
    {fk: [29, 42], ff: [27, 47], bk: [26, 45], bf: [26, 51], fe: [26, 31], fh: [28, 35], be: [27, 30], bh: [32, 33], bob: 1},
    {fk: [33, 41], ff: [34, 47], bk: [23, 44], bf: [19, 50], fe: [23, 30], fh: [20, 35], be: [32, 29], bh: [37, 29], bob: 0},
  ];
  const run: HTMLCanvasElement[] = runStride.map((st, i) =>
    renderPose({
      hipX: 26,
      hipY: 37 + st.bob,
      leanX: 3,
      headTiltY: 0,
      frontKneeX: st.fk[0],
      frontKneeY: st.fk[1],
      frontFootX: st.ff[0],
      frontFootY: st.ff[1],
      backKneeX: st.bk[0],
      backKneeY: st.bk[1],
      backFootX: st.bf[0],
      backFootY: st.bf[1],
      frontElbowX: st.fe[0],
      frontElbowY: st.fe[1] + st.bob,
      frontHandX: st.fh[0],
      frontHandY: st.fh[1] + st.bob,
      backElbowX: st.be[0],
      backElbowY: st.be[1] + st.bob,
      backHandX: st.bh[0],
      backHandY: st.bh[1] + st.bob,
      cloakBackSpread: 5,
      cloakLift: -2,
      hairLift: i % 2 === 0 ? -1 : 0,
      hairStream: 2,
    }),
  );

  // Rising jump (4 frames)
  const jump: HTMLCanvasElement[] = [0, 1, 2, 3].map((i) =>
    renderPose({
      hipX: 27,
      hipY: 36 - Math.min(2, i),
      leanX: 2,
      headTiltY: -1,
      frontKneeX: 33,
      frontKneeY: 40 - i,
      frontFootX: 31,
      frontFootY: 46 - i,
      backKneeX: 25,
      backKneeY: 44,
      backFootX: 23,
      backFootY: 51,
      frontElbowX: 24,
      frontElbowY: 26,
      frontHandX: 30,
      frontHandY: 22,
      backElbowX: 30,
      backElbowY: 27,
      backHandX: 35,
      backHandY: 24,
      cloakBackSpread: 4,
      cloakLift: 2,
      hairLift: 2,
      hairStream: 2,
    }),
  );

  // Descending fall (4 frames)
  const fall: HTMLCanvasElement[] = [0, 1, 2, 3].map((i) =>
    renderPose({
      hipX: 27,
      hipY: 36,
      leanX: 1,
      headTiltY: 1,
      frontKneeX: 30,
      frontKneeY: 44,
      frontFootX: 29,
      frontFootY: 50,
      backKneeX: 24,
      backKneeY: 43,
      backFootX: 22,
      backFootY: 49,
      frontElbowX: 21,
      frontElbowY: 26,
      frontHandX: 17,
      frontHandY: 22,
      backElbowX: 32,
      backElbowY: 25,
      backHandX: 36,
      backHandY: 21,
      cloakBackSpread: 6,
      cloakLift: -4 - (i % 2),
      hairLift: -3,
      hairStream: 2,
    }),
  );

  // Updraft Glide (4 frames — arms & coat flared wide!)
  const glide: HTMLCanvasElement[] = [0, 1, 2, 3].map((i) =>
    renderPose({
      hipX: 27,
      hipY: 36 + (i % 2),
      leanX: 2,
      headTiltY: 0,
      frontKneeX: 30,
      frontKneeY: 44,
      frontFootX: 29,
      frontFootY: 50,
      backKneeX: 25,
      backKneeY: 44,
      backFootX: 23,
      backFootY: 50,
      frontElbowX: 19,
      frontElbowY: 23,
      frontHandX: 14,
      frontHandY: 20 + (i % 2),
      backElbowX: 34,
      backElbowY: 23,
      backHandX: 40,
      backHandY: 20 - (i % 2),
      cloakBackSpread: 8,
      cloakLift: -5,
      hairLift: -3,
      hairStream: 3,
    }),
  );

  // Gale Dash & Aeolian Surge (4 frames — deep horizontal aerodynamic sprint!)
  const dash: HTMLCanvasElement[] = [0, 1, 2, 3].map(() =>
    renderPose({
      hipX: 25,
      hipY: 38,
      leanX: 8,
      headTiltY: 2,
      frontKneeX: 35,
      frontKneeY: 41,
      frontFootX: 34,
      frontFootY: 47,
      backKneeX: 17,
      backKneeY: 42,
      backFootX: 10,
      backFootY: 45,
      frontElbowX: 28,
      frontElbowY: 26,
      frontHandX: 20,
      frontHandY: 28,
      backElbowX: 37,
      backElbowY: 24,
      backHandX: 43,
      backHandY: 23,
      cloakBackSpread: 10,
      cloakLift: -5,
      hairLift: -1,
      hairStream: 5,
      dashGlow: true,
    }),
  );

  // Wind Blade Slash (5 frames)
  const slashFrames = [
    {fh: [21, 17], fe: [24, 22], tip: [14, 8], lean: 1},
    {fh: [34, 16], fe: [30, 20], tip: [45, 9], lean: 3},
    {fh: [38, 26], fe: [33, 25], tip: [49, 26], lean: 5},
    {fh: [36, 34], fe: [32, 29], tip: [46, 41], lean: 4},
    {fh: [30, 35], fe: [28, 30], tip: [39, 44], lean: 2},
  ];
  const slash: HTMLCanvasElement[] = slashFrames.map((sf, i) =>
    renderPose({
      hipX: 25,
      hipY: 38,
      leanX: sf.lean,
      headTiltY: 0,
      frontKneeX: 31,
      frontKneeY: 45,
      frontFootX: 33,
      frontFootY: 51,
      backKneeX: 21,
      backKneeY: 45,
      backFootX: 18,
      backFootY: 51,
      frontElbowX: sf.fe[0],
      frontElbowY: sf.fe[1],
      frontHandX: sf.fh[0],
      frontHandY: sf.fh[1],
      backElbowX: 22,
      backElbowY: 30,
      backHandX: 19,
      backHandY: 33,
      cloakBackSpread: 6 + i,
      cloakLift: -2,
      hairLift: -1,
      hairStream: 3,
      blade: {tipX: sf.tip[0], tipY: sf.tip[1], phase: i},
    }),
  );

  // Hurt / Knockback Recoil (4 frames)
  const hurt: HTMLCanvasElement[] = [0, 1, 2, 3].map((i) =>
    renderPose({
      hipX: 28,
      hipY: 38,
      leanX: -3 + Math.floor(i / 2),
      headTiltY: -1,
      frontKneeX: 30,
      frontKneeY: 45,
      frontFootX: 31,
      frontFootY: 51,
      backKneeX: 25,
      backKneeY: 45,
      backFootX: 23,
      backFootY: 51,
      frontElbowX: 29,
      frontElbowY: 27,
      frontHandX: 33,
      frontHandY: 23,
      backElbowX: 22,
      backElbowY: 30,
      backHandX: 18,
      backHandY: 34,
      cloakBackSpread: 2,
      cloakLift: -2,
      hairLift: -1,
      hairStream: 1,
      useIdleFace: true,
      hurt: i < 2,
    }),
  );

  return {idle, run, jump, fall, glide, dash, attack: dash, slash, hurt};
}

export class ZephyrusModel {
  private sheets: Record<string, HTMLCanvasElement[]>;
  private tintedCache = new Map<string, HTMLCanvasElement>();

  constructor() {
    this.sheets = buildActionSheets();
  }

  getNextState(
    currentState: SpriteAnimationState,
    deltaTime: number,
  ): SpriteAnimationState {
    const config =
      ZEPHYRUS_MODEL_CONFIG[currentState.currentAction] ??
      ZEPHYRUS_MODEL_CONFIG.idle;
    const nextState = {...currentState};
    nextState.timer += deltaTime;
    const frameDuration = 1 / config.fps;

    if (nextState.timer >= frameDuration) {
      const framesToAdvance = Math.floor(nextState.timer / frameDuration);
      nextState.timer %= frameDuration;
      const rawNext = nextState.currentFrame + framesToAdvance;
      if (config.loop === false && rawNext >= config.totalFrames) {
        nextState.currentFrame = config.totalFrames - 1;
      } else {
        nextState.currentFrame = rawNext % config.totalFrames;
      }
    }
    return nextState;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    _loadedImages?: Record<string, HTMLImageElement | null>,
  ): void {
    const frames = this.sheets[state.currentAction] ?? this.sheets.idle;
    const frame = frames[state.currentFrame % frames.length];
    if (!frame) return;
    ctx.drawImage(frame, Math.round(x), Math.round(y), width, height);
  }

  /** Renders a crisp solid-tint silhouette for dash & Aeolian Surge afterimages. */
  drawSilhouette(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    tintColor: string,
  ): void {
    const frames = this.sheets[state.currentAction] ?? this.sheets.idle;
    const idx = state.currentFrame % frames.length;
    const key = `${state.currentAction}:${idx}:${tintColor}`;
    let tinted = this.tintedCache.get(key);
    if (!tinted) {
      const src = frames[idx];
      tinted = document.createElement('canvas');
      tinted.width = src.width;
      tinted.height = src.height;
      const tctx = tinted.getContext('2d')!;
      tctx.imageSmoothingEnabled = false;
      tctx.drawImage(src, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = tintColor;
      tctx.fillRect(0, 0, src.width, src.height);
      this.tintedCache.set(key, tinted);
    }
    ctx.drawImage(tinted, Math.round(x), Math.round(y), width, height);
  }
}
