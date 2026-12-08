import {THEME} from './constants';
import {WindTunnelDef} from './levels';

/**
 * Integer Midpoint (Bresenham) pixel circle with zero anti-aliasing.
 */
export function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
): void {
  const r = Math.floor(Math.max(0, radius));
  if (r <= 0) return;
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  ctx.fillStyle = color;

  let x = r;
  let y = 0;
  let err = 1 - r;

  while (x >= y) {
    ctx.fillRect(ix + x, iy + y, 1, 1);
    ctx.fillRect(ix + y, iy + x, 1, 1);
    ctx.fillRect(ix - y, iy + x, 1, 1);
    ctx.fillRect(ix - x, iy + y, 1, 1);
    ctx.fillRect(ix - x, iy - y, 1, 1);
    ctx.fillRect(ix - y, iy - x, 1, 1);
    ctx.fillRect(ix + y, iy - x, 1, 1);
    ctx.fillRect(ix + x, iy - y, 1, 1);
    y += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x) + 1;
    }
  }
}

/**
 * Partial Bresenham-style pixel arc (used for depleting Constellation Anchor ring).
 */
export function drawPixelArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fraction: number,
  color: string,
): void {
  const r = Math.floor(Math.max(0, radius));
  const f = Math.max(0, Math.min(1, fraction));
  if (r <= 0 || f <= 0) return;
  const steps = Math.max(12, Math.floor(r * 6.5));
  const maxSteps = Math.floor(steps * f);
  ctx.fillStyle = color;
  for (let i = 0; i <= maxSteps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    ctx.fillRect(px, py, 1, 1);
  }
}

/**
 * Integer Bresenham line renderer for crisp pixel wind ribbons and aim telegraphs.
 */
export function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  const t = Math.max(1, Math.round(thickness));
  ctx.fillStyle = color;

  let guard = 0;
  while (guard < 600) {
    ctx.fillRect(ix0, iy0, t, t);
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
    guard += 1;
  }
}

/**
 * High-contrast pixel aim arrow drawn around Zephyrus during 3-frame Aeolian Surge hit-stop.
 */
export function drawAimTelegraph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dirX: number,
  dirY: number,
): void {
  const len = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / len;
  const ny = dirY / len;
  const startX = cx + nx * 14;
  const startY = cy + ny * 14;
  const tipX = cx + nx * 36;
  const tipY = cy + ny * 36;

  // Outer Bresenham freeze halo
  drawPixelCircle(ctx, cx, cy, 16, THEME.zephyrusHighlight);
  drawPixelCircle(ctx, cx, cy, 18, THEME.starlightCyan);

  // Dark outline + bright emerald/starlight arrow shaft
  drawPixelLine(ctx, startX, startY + 1, tipX, tipY + 1, THEME.deepVoid, 2);
  drawPixelLine(ctx, startX, startY, tipX, tipY, THEME.zephyrusEmerald, 2);
  drawPixelLine(ctx, startX, startY, tipX, tipY, THEME.starlightCyan, 1);

  // Pixel arrowhead barbs
  const perpX = -ny;
  const perpY = nx;
  const baseX = tipX - nx * 7;
  const baseY = tipY - ny * 7;
  drawPixelLine(
    ctx,
    tipX,
    tipY,
    baseX + perpX * 6,
    baseY + perpY * 6,
    THEME.starlightCyan,
    2,
  );
  drawPixelLine(
    ctx,
    tipX,
    tipY,
    baseX - perpX * 6,
    baseY - perpY * 6,
    THEME.starlightCyan,
    2,
  );
  ctx.fillStyle = THEME.zephyrusHighlight;
  ctx.fillRect(Math.round(tipX) - 1, Math.round(tipY) - 1, 3, 3);
}

/**
 * Pre-bakes a crisp 480x270 scanline + subtle corner vignette overlay once.
 */
export function createScanlineOverlay(
  width: number,
  height: number,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Subtle 1px horizontal scanlines
  ctx.fillStyle = 'rgba(9, 6, 20, 0.14)';
  for (let y = 0; y < height; y += 2) {
    ctx.fillRect(0, y, width, 1);
  }

  // Deep-void edge vignette
  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.hypot(cx, cy);
  if (Number.isFinite(outerR) && outerR > 0) {
    const grad = ctx.createRadialGradient(cx, cy, outerR * 0.56, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(9, 6, 20, 0)');
    grad.addColorStop(1, 'rgba(9, 6, 20, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  return c;
}

/**
 * Crisp 16-bit ancient temple masonry platform in the locked GDD void/indigo palette.
 */
export function drawStonePlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);

  // Main fill
  ctx.fillStyle = THEME.tileFill;
  ctx.fillRect(ix, iy, iw, ih);

  // Outer carved stone border
  ctx.fillStyle = THEME.tileEdge;
  ctx.fillRect(ix, iy, iw, 2);
  ctx.fillRect(ix, iy, 2, ih);
  ctx.fillRect(ix + iw - 2, iy, 2, ih);
  ctx.fillRect(ix, iy + ih - 1, iw, 1);

  // Crisp top highlight bevel
  ctx.fillStyle = THEME.tileHighlight;
  ctx.fillRect(ix + 2, iy + 2, Math.max(0, iw - 4), 1);

  // Pixel brick mortar joints & faint violet rune inlays
  ctx.fillStyle = THEME.midBg;
  for (let rowY = iy + 10; rowY < iy + ih - 2; rowY += 12) {
    ctx.fillRect(ix + 2, rowY, Math.max(0, iw - 4), 1);
    const offset = ((rowY - iy) / 12) % 2 === 0 ? 14 : 6;
    for (let colX = ix + offset; colX < ix + iw - 4; colX += 20) {
      ctx.fillRect(colX, rowY - 10, 1, 10);
    }
  }

  // Subtle emerald wind-moss accents along top cornice
  ctx.fillStyle = THEME.zephyrusJade;
  for (let mx = ix + 8; mx < ix + iw - 10; mx += 26) {
    ctx.fillRect(mx, iy, 6, 1);
    ctx.fillRect(mx + 2, iy + 1, 3, 1);
  }
}

/**
 * Harmonic Ghost Platform: translucent violet outline when ethereal, solid violet/cyan
 * stone when pulsed by Lyra, flickering rapidly in its final 0.7s.
 */
export function drawHarmonicPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  solidTimer: number,
  maxDuration: number,
  time: number,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);

  if (solidTimer > 0) {
    const fading = solidTimer <= 0.7;
    const blinkOff = fading && Math.floor(time * 22) % 2 === 0;
    const ratio = Math.max(0, Math.min(1, solidTimer / Math.max(0.1, maxDuration)));

    ctx.fillStyle = blinkOff ? 'rgba(91, 42, 157, 0.45)' : THEME.lyraIndigo;
    ctx.fillRect(ix, iy, iw, ih);

    // Inner violet sheen
    ctx.fillStyle = blinkOff ? THEME.lyraViolet : THEME.lyraPurple;
    ctx.fillRect(ix + 1, iy + 1, Math.max(0, iw - 2), 2);
    ctx.fillRect(ix, iy, iw, 1);
    ctx.fillRect(ix, iy + ih - 1, iw, 1);
    ctx.fillRect(ix, iy, 1, ih);
    ctx.fillRect(ix + iw - 1, iy, 1, ih);

    // Bright starlight cyan top crest & decay meter bar
    const barW = Math.round(Math.max(0, iw - 4) * ratio);
    ctx.fillStyle = fading ? THEME.hazardBright : THEME.starlightCyan;
    ctx.fillRect(ix + 2, iy + 1, barW, 1);

    // Decorative harmonic diamond glyphs
    ctx.fillStyle = THEME.starlightCyan;
    for (let gx = ix + 10; gx < ix + iw - 8; gx += 18) {
      ctx.fillRect(gx, iy + Math.floor(ih / 2), 2, 2);
    }
  } else {
    // Translucent dashed violet ghost outline
    ctx.fillStyle = 'rgba(91, 42, 157, 0.16)';
    ctx.fillRect(ix + 1, iy + 1, Math.max(0, iw - 2), Math.max(0, ih - 2));

    const shimmer = Math.floor(time * 8) % 6;
    ctx.fillStyle = THEME.lyraPurple;
    for (let px = ix; px < ix + iw; px += 4) {
      if ((px - ix + shimmer) % 8 < 4) {
        ctx.fillRect(px, iy, Math.min(2, ix + iw - px), 1);
        ctx.fillRect(px, iy + ih - 1, Math.min(2, ix + iw - px), 1);
      }
    }
    for (let py = iy; py < iy + ih; py += 4) {
      ctx.fillRect(ix, py, 1, 2);
      ctx.fillRect(ix + iw - 1, py, 1, 2);
    }

    // Center harmonic resonance dot inviting a pulse
    const midX = ix + Math.floor(iw / 2);
    const midY = iy + Math.floor(ih / 2);
    ctx.fillStyle = THEME.starlightCyan;
    ctx.fillRect(midX - 1, midY, 2, 1);
  }
}

/**
 * Directional Emerald Wind Tunnel with pixel airflow streaks & rising/horizontal chevrons.
 */
export function drawWindTunnel(
  ctx: CanvasRenderingContext2D,
  wt: WindTunnelDef,
  time: number,
): void {
  const ix = Math.round(wt.x);
  const iy = Math.round(wt.y);
  const iw = Math.round(wt.w);
  const ih = Math.round(wt.h);

  // Subtle translucent emerald air column
  ctx.fillStyle = 'rgba(44, 232, 138, 0.11)';
  ctx.fillRect(ix, iy, iw, ih);

  // Edge airflow boundary lines
  ctx.fillStyle = 'rgba(44, 232, 138, 0.35)';
  const isVertical = Math.abs(wt.vy) >= Math.abs(wt.vx);

  if (isVertical) {
    ctx.fillRect(ix, iy, 1, ih);
    ctx.fillRect(ix + iw - 1, iy, 1, ih);

    // Rising emerald pixel streaks
    const dir = wt.vy < 0 ? -1 : 1;
    const cols = Math.max(3, Math.floor(iw / 9));
    for (let c = 0; c < cols; c++) {
      const sx = ix + 4 + Math.floor((c / cols) * (iw - 8));
      const speed = 90 + (c % 3) * 28;
      const offset = ((time * speed + c * 37) % ih + ih) % ih;
      const sy = dir < 0 ? iy + ih - offset : iy + offset;
      const len = 10 + (c % 2) * 8;
      const clampedY = Math.max(iy, Math.min(iy + ih - len, sy));
      ctx.fillStyle = c % 2 === 0 ? THEME.zephyrusEmerald : THEME.zephyrusHighlight;
      ctx.fillRect(Math.round(sx), Math.round(clampedY), 1, Math.min(len, ih));
    }

    // Rising pixel chevrons
    const chevY = iy + ih - (((time * 75) % Math.max(24, ih)) + 10);
    const midX = ix + Math.floor(iw / 2);
    if (chevY > iy + 4 && chevY < iy + ih - 4) {
      ctx.fillStyle = THEME.zephyrusHighlight;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(midX - i, Math.round(chevY) + i, 1, 1);
        ctx.fillRect(midX + i, Math.round(chevY) + i, 1, 1);
      }
    }
  } else {
    ctx.fillRect(ix, iy, iw, 1);
    ctx.fillRect(ix, iy + ih - 1, iw, 1);

    // Horizontal emerald wind streaks
    const dir = wt.vx >= 0 ? 1 : -1;
    const rows = Math.max(3, Math.floor(ih / 9));
    for (let r = 0; r < rows; r++) {
      const sy = iy + 4 + Math.floor((r / rows) * (ih - 8));
      const speed = 110 + (r % 3) * 32;
      const offset = ((time * speed + r * 41) % iw + iw) % iw;
      const sx = dir > 0 ? ix + offset : ix + iw - offset;
      const len = 14 + (r % 2) * 8;
      const clampedX = Math.max(ix, Math.min(ix + iw - len, sx));
      ctx.fillStyle = r % 2 === 0 ? THEME.zephyrusEmerald : THEME.zephyrusHighlight;
      ctx.fillRect(Math.round(clampedX), Math.round(sy), Math.min(len, iw), 1);
    }

    // Horizontal chevron
    const chevX = ix + (((time * 85) % Math.max(24, iw - 12)) + 6);
    const midY = iy + Math.floor(ih / 2);
    ctx.fillStyle = THEME.zephyrusHighlight;
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(Math.round(chevX) - i, midY - i, 1, 1);
      ctx.fillRect(Math.round(chevX) - i, midY + i, 1, 1);
    }
  }
}

/**
 * Constellation Checkpoint Obelisk with emerald-violet flame & Bresenham halo when active.
 */
export function drawCheckpoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
  time: number,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);

  // Carved stone plinth
  ctx.fillStyle = THEME.tileFill;
  ctx.fillRect(ix - 7, iy - 5, 14, 5);
  ctx.fillStyle = THEME.tileEdge;
  ctx.fillRect(ix - 7, iy - 5, 14, 1);

  // Obelisk spire
  ctx.fillStyle = THEME.lyraIndigo;
  ctx.fillRect(ix - 4, iy - 24, 8, 19);
  ctx.fillStyle = active ? THEME.zephyrusEmerald : THEME.tileEdge;
  ctx.fillRect(ix - 4, iy - 24, 1, 19);
  ctx.fillRect(ix + 3, iy - 24, 1, 19);
  ctx.fillRect(ix - 3, iy - 25, 6, 1);

  // Rune strip
  ctx.fillStyle = active ? THEME.starlightCyan : THEME.lyraViolet;
  ctx.fillRect(ix - 1, iy - 21, 2, 3);
  ctx.fillRect(ix - 1, iy - 15, 2, 3);
  ctx.fillRect(ix - 1, iy - 9, 2, 2);

  // Floating constellation beacon
  const bob = Math.round(Math.sin(time * 4.5) * 2);
  const flameY = iy - 31 + bob;
  if (active) {
    const ringR = 8 + Math.round(Math.sin(time * 6) * 2);
    drawPixelCircle(ctx, ix, flameY, ringR, THEME.zephyrusEmerald);
    drawPixelCircle(ctx, ix, flameY, Math.max(3, ringR - 4), THEME.lyraPurple);
    ctx.fillStyle = THEME.zephyrusHighlight;
    ctx.fillRect(ix - 2, flameY - 2, 4, 4);
    ctx.fillStyle = THEME.starlightCyan;
    ctx.fillRect(ix - 1, flameY - 1, 2, 2);
  } else {
    ctx.fillStyle = THEME.lyraViolet;
    ctx.fillRect(ix - 2, flameY - 1, 4, 3);
    ctx.fillStyle = THEME.lyraPurple;
    ctx.fillRect(ix - 1, flameY, 2, 1);
  }
}

/**
 * Crisp pixel cursor reticle in 480x270 virtual space (desktop mouse mode only).
 */
export function drawVirtualReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  anchored: boolean,
  pulseReady: boolean,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const color = anchored
    ? THEME.starlightCyan
    : pulseReady
      ? THEME.lyraPurple
      : THEME.lyraViolet;

  ctx.fillStyle = THEME.deepVoid;
  ctx.fillRect(ix - 6, iy - 1, 4, 3);
  ctx.fillRect(ix + 3, iy - 1, 4, 3);
  ctx.fillRect(ix - 1, iy - 6, 3, 4);
  ctx.fillRect(ix - 1, iy + 3, 3, 4);

  ctx.fillStyle = color;
  ctx.fillRect(ix - 5, iy, 3, 1);
  ctx.fillRect(ix + 3, iy, 3, 1);
  ctx.fillRect(ix, iy - 5, 1, 3);
  ctx.fillRect(ix, iy + 3, 1, 3);

  ctx.fillStyle = THEME.starlightCyan;
  ctx.fillRect(ix, iy, 1, 1);
}

/**
 * Distant 0.14x parallax astral temple spires behind the ruins backdrop.
 */
export function drawDistantSkyline(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  canvasWidth: number,
  canvasHeight: number,
  time: number,
): void {
  const span = 560;
  const shiftX = Math.floor((camX * 0.14) % span);
  const baseY = Math.round(canvasHeight - Math.min(28, camY * 0.08));

  ctx.save();
  for (let rep = -1; rep <= 1; rep++) {
    const ox = -shiftX + rep * span;
    for (let i = 0; i < 8; i++) {
      const h = 42 + ((i * 29) % 58);
      const w = 22 + ((i * 13) % 24);
      const sx = Math.round(ox + i * 70);
      const sy = baseY - h;
      if (sx + w < 0 || sx > canvasWidth) continue;

      ctx.fillStyle = '#0D0820';
      ctx.fillRect(sx, sy, w, h + 32);
      // Stepped spire crown
      ctx.fillRect(sx + 4, sy - 8, Math.max(4, w - 8), 8);
      if (i % 2 === 0) {
        ctx.fillRect(sx + Math.floor(w / 2) - 2, sy - 16, 4, 8);
        // Tiny distant sanctuary beacon
        const pulse = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(time * 2 + i));
        ctx.fillStyle = `rgba(163, 85, 245, ${pulse.toFixed(2)})`;
        ctx.fillRect(sx + Math.floor(w / 2) - 1, sy - 18, 2, 2);
      }
      // Subtle lit window slit
      if (i % 3 === 1) {
        ctx.fillStyle = 'rgba(44, 232, 138, 0.22)';
        ctx.fillRect(sx + Math.floor(w / 2) - 1, sy + 12, 2, 6);
      }
    }
  }
  ctx.restore();
}

/**
 * Deep-void ground mist along the bottom chasm boundary of a stage.
 */
export function drawAbyssMist(
  ctx: CanvasRenderingContext2D,
  camX: number,
  levelWidth: number,
  levelHeight: number,
  canvasWidth: number,
  time: number,
): void {
  const startX = Math.max(0, Math.floor(camX / 24) * 24 - 24);
  const endX = Math.min(levelWidth, Math.ceil(camX + canvasWidth) + 24);
  const baseY = levelHeight - 14;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 6, 20, 0.52)';
  ctx.fillRect(startX, baseY, endX - startX, 20);
  for (let x = startX; x < endX; x += 18) {
    const wave = Math.round(Math.sin(time * 1.8 + x * 0.04) * 2);
    ctx.fillStyle = 'rgba(91, 42, 157, 0.16)';
    ctx.fillRect(x, baseY - 2 + wave, 14, 6);
    ctx.fillStyle = 'rgba(44, 232, 138, 0.08)';
    ctx.fillRect(x + 4, baseY + 2 - wave, 8, 3);
  }
  ctx.restore();
}

/**
 * Crisp integer-snapped pixel text popup in 480x270 world space.
 */
export function drawPixelPopupText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  alpha = 1,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = THEME.deepVoid;
  ctx.fillText(text, ix + 1, iy + 1);
  ctx.fillText(text, ix - 1, iy);
  ctx.fillStyle = color;
  ctx.fillText(text, ix, iy);
  ctx.restore();
}

