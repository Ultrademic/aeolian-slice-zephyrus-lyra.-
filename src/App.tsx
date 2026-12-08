// tslint:disable
/* eslint-disable */
import {
  Anchor,
  ChevronLeft,
  Heart,
  ChevronRight,
  HelpCircle,
  Menu,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Trophy,
  Activity,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {FullscreenButton} from './FullscreenButton';
import {ControllerDiagram} from './ControllerDiagram';
import {emptyPad, padHasActivity, readGamepad, type PadState} from './gamepad';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  getConfig,
  LYDIAN_SCALE_HZ,
  MUSIC_TRACKS,
  STORAGE_KEYS,
  THEME,
} from './constants';
import {
  computeResonanceRank,
  DIALOGUE_SCRIPTS,
  DialogueBox,
  DialogueContext,
  DialogueSequence,
  getRankBadgeClasses,
  getStageParSeconds,
  loadStageRecords,
  ResonanceRank,
  saveStageRecord,
  StageRecordsMap,
} from './DialogueBox';
import {LevelData, LEVELS, PlatformDef, TOTAL_LEVELS, WindTunnelDef} from './levels';
import {TitleScreen} from './TitleScreen';
import {drawDecor} from './decor';
import {
  abilitiesForStage,
  deleteSlot,
  getActiveSlot,
  hasProgress,
  loadSave,
  LyraAbilities,
  newSave,
  SaveData,
  setActiveSlot,
  slotSummaries,
  writeSave,
} from './save';
import {
  createScanlineOverlay,
  drawAbyssMist,
  drawAimTelegraph,
  drawCheckpoint,
  drawDistantSkyline,
  drawHarmonicPlatform,
  drawPixelArc,
  drawPixelCircle,
  drawPixelLine,
  drawPixelPopupText,
  drawStonePlatform,
  drawVirtualReticle,
  drawWindTunnel,
} from './pixelRenderer';
import type {SpriteAnimationState} from './SpriteRenderer';
import {ZephyrusModel} from './ZephyrusModel';
import {
  approach,
  createTouchState,
  FloatingStick,
  HoldButton,
  shapeAxis,
  shapeStick,
  TapButton,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  createFixedStepper,
  drawAsset,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  useAssets,
  useAutoFocus,
  useInput,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const ASSETS_MANIFEST: Record<string, string> = {
  title_sanctuary_bg: 'assets/images/title_sanctuary_bg.png',
  portrait_zephyrus: 'assets/images/portrait_zephyrus.png',
  portrait_lyra: 'assets/images/portrait_lyra.png',
  astral_ruins_bg: 'assets/images/astral_ruins_bg.png',
  lyra_companion: 'assets/images/lyra_companion.png',
  astral_portal: 'assets/images/astral_portal.png',
  void_spikes: 'assets/images/void_spikes.png',
  void_sentinel: 'assets/images/void_sentinel.png',
  starlight_shard: 'assets/images/starlight_shard.png',
  harmonic_crystal: 'assets/images/harmonic_crystal.png',
};

// soft additive glow used by crystal walls
function glow2(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.globalAlpha = 0.12;
  c.fillStyle = THEME.starlightCyan;
  c.beginPath();
  c.ellipse(Math.round(x), Math.round(y), 12, r, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// Lyra ability + platform timings (seconds)
const WARD_DURATION = 4;
const WARD_COOLDOWN = 9;
const LIGHT_DURATION = 6.5;
const LIGHT_COOLDOWN = 8;
const LIGHT_RADIUS = 420;
const CRUMBLE_DELAY = 0.55;
const CRUMBLE_GONE = 2.6;
const SLICE_COOLDOWN = 0.34; // Wind Blade: seconds between slashes
const SLICE_RADIUS = 36; // reach of the blade arc in pixels
const SLICE_SWEEP = 0.09; // how fast the blade sweeps (the tracer head)
const SLICE_TRAIL = 0.24; // how long the green tracer takes to fade
const HEAL_COOLDOWN = 18; // Lyra's Heal: seconds until she can mend you again

/** Where a moving platform is at time `t` (eased: it slows down at both ends). */
function moverOffset(m: NonNullable<PlatformDef['move']>, t: number) {
  const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / m.period + (m.phase ?? 0)));
  return {ox: m.dx * k, oy: m.dy * k};
}

/** Is this wind tunnel blowing right now? Steady tunnels always are; pulsing ones follow a timer. */
function gustPhase(wt: WindTunnelDef, t: number): {active: boolean; warn: boolean} {
  if (!wt.pulse) return {active: true, warn: false};
  const {period, on, phase = 0} = wt.pulse;
  const c = (((t + phase) % period) + period) % period;
  const active = c < on;
  // "warn" = the last 0.7s before the gust starts (a shimmer tells you it is coming)
  const warn = !active && period - c <= 0.7;
  return {active, warn};
}

// ---- The Crown Warden (boss) ----
interface BossPillar {
  x: number;
  age: number; // negative = waiting its turn; 0..tele = telegraph; then strike
  tele: number;
  strike: number;
  hit: boolean;
  struckSound?: boolean;
}
interface BossState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mode: 'enter' | 'attack' | 'open' | 'stagger' | 'dying' | 'dead';
  timer: number; // generic countdown for the current mode
  volleysDone: number;
  pillars: BossPillar[];
  flash: number; // white hit flash timer
  targetX: number;
  openSide: -1 | 1;
  phase: 1 | 2 | 3;
  deflect: number; // little spark timer when a surge bounces off a shielded boss
  grace: number; // no contact damage while this is above 0 (just after a surge)
  ptimer: number; // while open (phase 2+): countdown to the next pillar aimed at your tower
  seed: number;
}

function getIntroDialogueForLevel(levelNum: number): DialogueSequence {
  const n = Math.min(Math.max(1, Math.floor(levelNum)), TOTAL_LEVELS);
  const ctx = `stage${n}_intro` as DialogueContext;
  return {context: ctx, lines: DIALOGUE_SCRIPTS[ctx]};
}
interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface HarmonicPulse {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
  surged: boolean;
}

interface RuntimeCrystal {
  id: string;
  x: number;
  y: number;
  tunedTimer: number;
  maxTune: number;
  retriggerCooldown: number;
}

interface RuntimeSentinel {
  id: string;
  x: number;
  baseY: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: number;
  bobAmp: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface WindRibbonPoint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  surge: boolean;
}

interface Afterimage {
  x: number;
  y: number;
  facingRight: boolean;
  animState: SpriteAnimationState;
  life: number;
  maxLife: number;
  surge: boolean;
}

interface StarSpec {
  x: number;
  y: number;
  phase: number;
  speed: number;
  bright: boolean;
}

interface WindWaveProjectile {
  x: number;
  y: number;
  vx: number;
  life: number;
  maxLife: number;
  dir: 1 | -1;
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface HarmonicTether {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
  color: string;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
  size: number;
}

interface HudTelemetry {
  lives: number;
  maxLives: number;
  dashReady: boolean;
  surgeChain: number;
  maxChain: number;
  shardsCollected: number;
  totalShards: number;
  stageTime: number;
  stageCode: string;
  stageName: string;
  anchored: boolean;
  bannerText: string | null;
  /** Lyra ability readiness: -1 = locked, 0..1 = recharging, 1 = ready. */
  ward: number;
  light: number;
  heal: number;
  blade: number;
  wardActive: boolean;
  bossHp: number; // -1 = no boss here
  bossMax: number;
  bossPhase: 1 | 2 | 3;
  bossMode: string;
}

interface SimState {
  levelData: LevelData;
  time: number;
  stageTime: number;
  // Player
  px: number;
  py: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  isGrounded: boolean;
  wasGrounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashBufferTimer: number;
  dashAvailable: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  isSurgeDash: boolean;
  surgeChain: number;
  maxChain: number;
  hitStopFrames: number;
  pendingSurgeDirX: number;
  pendingSurgeDirY: number;
  pendingSurgeOriginX: number;
  pendingSurgeOriginY: number;
  hurtTimer: number;
  invulnTimer: number;
  lives: number;
  animState: SpriteAnimationState;
  moveSmoothX: number;
  // Respawn checkpoint
  respawnX: number;
  respawnY: number;
  activatedCheckpoints: Record<string, boolean>;
  // Lyra companion
  lyraX: number;
  lyraY: number;
  lyraTargetX: number;
  lyraTargetY: number;
  lyraAnchored: boolean;
  lyraAnchorX: number;
  lyraAnchorY: number;
  lyraAnchorTimer: number;
  lyraMaxAnchor: number;
  pulseCooldown: number;
  // Lyra abilities (Starlight Ward / Lumen Sight) & crumbling platforms
  shieldTimer: number;
  shieldCooldown: number;
  lightTimer: number;
  lightCooldown: number;
  healCooldown: number;
  sliceCooldown: number;
  sliceFreeze: number; // frames of tiny hit-stop left after a slice connects
  comboStep: 0 | 1 | 2;
  comboWindow: number;
  slashes: Array<{t: number; dir: 1 | -1; step: 0 | 1 | 2}>;
  windWaves: WindWaveProjectile[];
  cutVines: Record<number, number>;
  broken: Record<string, boolean>; // crystal walls the blade has shattered
  /** Moving platforms (copies, so the shared level data is never changed). */
  movers: Array<{plat: PlatformDef; bx: number; by: number}>;
  boss: BossState | null;
  bossWarningCooldown: number;
  crystalSurge: boolean; // the surge we are in right now came from a tuned crystal
  pendingCrystalSurge: boolean;
  crumbles: Record<string, {shake: number; gone: number}>;
  nextPulseId: number;
  pulses: HarmonicPulse[];
  // World interactive states
  ghostTimers: Record<string, number>;
  crystals: RuntimeCrystal[];
  collectedShards: Record<string, boolean>;
  shardStreak: number;
  shardStreakTimer: number;
  sentinels: RuntimeSentinel[];
  // Camera & VFX
  camX: number;
  camY: number;
  shakeTimer: number;
  shakeIntensity: number;
  chromaticTimer: number;
  flashAlpha: number;
  flashColor: string;
  particles: Particle[];
  popups: FloatingPopup[];
  tethers: HarmonicTether[];
  ambientMotes: AmbientMote[];
  dustAccum: number;
  ribbons: WindRibbonPoint[];
  afterimages: Afterimage[];
  afterimageAccum: number;
  // Virtual pointer tracking
  cursorX: number;
  cursorY: number;
  cursorActive: boolean;
  // Stage intro banner
  bannerTimer: number;
  bannerText: string;
  // Completion lock
  stageCompleted: boolean;
  // Last HUD sync timestamp
  hudSyncAccum: number;
}

function createAmbientMotes(lvl: LevelData): AmbientMote[] {
  const count = Math.min(48, Math.max(18, Math.floor(lvl.width / 34)));
  const colors = [THEME.zephyrusEmerald, THEME.zephyrusHighlight, THEME.lyraPurple, THEME.starlightCyan];
  const motes: AmbientMote[] = [];
  for (let i = 0; i < count; i++) {
    const s1 = Math.sin(i * 91.7 + lvl.index * 17.3) * 43758.5453;
    const s2 = Math.sin(i * 213.1 + lvl.index * 53.9) * 43758.5453;
    const fx = s1 - Math.floor(s1);
    const fy = s2 - Math.floor(s2);
    motes.push({
      x: fx * lvl.width,
      y: 28 + fy * Math.max(120, lvl.height - 64),
      vx: ((i % 2 === 0 ? 1 : -1) * (4 + (i % 4) * 2)),
      vy: -2 - (i % 3) * 1.5,
      phase: i * 1.13,
      color: colors[i % colors.length],
      size: i % 5 === 0 ? 2 : 1,
    });
  }
  return motes;
}

function createStarField(count: number, width: number, height: number): StarSpec[] {
  const stars: StarSpec[] = [];
  for (let i = 0; i < count; i++) {
    // Deterministic seeded-style distribution
    const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const fx = s1 - Math.floor(s1);
    const fy = s2 - Math.floor(s2);
    stars.push({
      x: Math.floor(fx * width),
      y: Math.floor(fy * (height * 0.65)),
      phase: (i * 1.37) % (Math.PI * 2),
      speed: 1.8 + (i % 5) * 0.7,
      bright: i % 4 === 0,
    });
  }
  return stars;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function readStoredNumber(key: string, fallback = 0): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(Math.floor(value)));
  } catch {
    // Ignore storage errors in sandboxed frames
  }
}

function playLydianSurgeChord(chain: number): void {
  const idx = clamp(chain - 1, 0, LYDIAN_SCALE_HZ.length - 1);
  const root = LYDIAN_SCALE_HZ[idx];
  const fifth = root * 1.498;
  const ninth = root * 2.0;
  gameAudio.playTone({type: 'triangle', freq: root, freqTo: root * 1.03, dur: 0.28, gain: 0.14});
  gameAudio.playTone({type: 'sine', freq: fifth, freqTo: fifth * 1.02, dur: 0.34, gain: 0.1});
  gameAudio.playTone({type: 'sine', freq: ninth, dur: 0.22, gain: 0.07});
}

function playHarmonicPulseChime(): void {
  gameAudio.playTone({type: 'sine', freq: 587.33, freqTo: 880, dur: 0.24, gain: 0.1});
  gameAudio.playTone({type: 'triangle', freq: 440, freqTo: 659.25, dur: 0.28, gain: 0.08});
}

function playWindBladeCombo(step: 0 | 1 | 2): void {
  if (step === 0) {
    gameAudio.playTone({type: 'sawtooth', freq: 720, freqTo: 240, dur: 0.11, gain: 0.08});
    gameAudio.playTone({type: 'triangle', freq: 520, freqTo: 310, dur: 0.1, gain: 0.06});
  } else if (step === 1) {
    gameAudio.playTone({type: 'sawtooth', freq: 420, freqTo: 980, dur: 0.12, gain: 0.08});
    gameAudio.playTone({type: 'sine', freq: 659.25, freqTo: 880, dur: 0.13, gain: 0.06});
  } else {
    gameAudio.playTone({type: 'sawtooth', freq: 880, freqTo: 220, dur: 0.2, gain: 0.11});
    gameAudio.playTone({type: 'triangle', freq: 392, freqTo: 783.99, dur: 0.24, gain: 0.1});
    gameAudio.playTone({type: 'sine', freq: 1046.5, freqTo: 1318.51, dur: 0.2, gain: 0.07});
  }
}

function playVineSnip(): void {
  gameAudio.playTone({type: 'triangle', freq: 840, freqTo: 480, dur: 0.07, gain: 0.07});
}

function playCrystalShatter(): void {
  gameAudio.playTone({type: 'sine', freq: 1174.66, freqTo: 1760, dur: 0.16, gain: 0.09});
  gameAudio.playTone({type: 'triangle', freq: 880, freqTo: 523.25, dur: 0.22, gain: 0.09});
}

function playSentinelSlice(): void {
  gameAudio.playTone({type: 'square', freq: 440, freqTo: 150, dur: 0.12, gain: 0.09});
  gameAudio.playTone({type: 'sine', freq: 783.99, freqTo: 1174.66, dur: 0.15, gain: 0.07});
}

function playShardStreak(streak: number): void {
  const idx = clamp(streak - 1, 0, LYDIAN_SCALE_HZ.length - 1);
  const root = LYDIAN_SCALE_HZ[idx] * 2;
  gameAudio.playTone({type: 'sine', freq: root, freqTo: root * 1.25, dur: 0.15, gain: 0.08});
}

function playBossTelegraphCue(): void {
  gameAudio.playTone({type: 'sine', freq: 293.66, freqTo: 440, dur: 0.22, gain: 0.07});
}

function playBossPillarStrikeCue(): void {
  gameAudio.playTone({type: 'sawtooth', freq: 185, freqTo: 65, dur: 0.2, gain: 0.11});
}

function playBossPhaseShiftCue(): void {
  gameAudio.playTone({type: 'sawtooth', freq: 220, freqTo: 440, dur: 0.35, gain: 0.12});
  gameAudio.playTone({type: 'triangle', freq: 329.63, freqTo: 659.25, dur: 0.38, gain: 0.1});
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const scanlineRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRendererRef = useRef<ZephyrusModel | null>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper> | undefined>(undefined);
  const starsRef = useRef<StarSpec[]>([]);

  // --- GLOBAL PAUSE STATE ---
  const lastCancelRef = useRef(false);

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;

  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
  }
  if (!spriteRendererRef.current) {
    spriteRendererRef.current = new ZephyrusModel();
  }
  if (starsRef.current.length === 0) {
    starsRef.current = createStarField(56, canvasWidth, canvasHeight);
  }

  // --- TOUCH CONTROLS ---
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // --- GAMEPAD (Backbone / standard controller) ---
  const padRef = useRef<PadState>(emptyPad());
  const padPrevRef = useRef<PadState>(emptyPad());
  const [padConnected, setPadConnected] = useState(false);
  const [touchOverridesPad, setTouchOverridesPad] = useState(false);
  const [padToast, setPadToast] = useState<string | null>(null);
  const padToastTimerRef = useRef<number | null>(null);
  // Touch buttons hide while a controller is in use; the first screen touch brings them back.
  const touchUiVisible = showTouchControls && !(padConnected && !touchOverridesPad);

  // A finger on the screen brings the touch buttons back (also if a controller stays connected).
  useEffect(() => {
    const onTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') setTouchOverridesPad(true);
    };
    window.addEventListener('pointerdown', onTouch, true);
    return () => window.removeEventListener('pointerdown', onTouch, true);
  }, []);

  // --- DO NOT REMOVE: PLAYGROUND SAVE/RESUME ---
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(Math.max(1, initialLevel), TOTAL_LEVELS);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    lives: getConfig('startingLives'),
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  // --- OVERLAY, DIALOGUE, BANNER & AUDIO MENU STATES (Decoupled from gameState.status) ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  // --- LOCAL SAVE (stage reached, Lyra abilities, settings) ---
  const [saveData, setSaveData] = useState<SaveData | null>(() =>
    // loadSave also upgrades an old v0.3 save (and moves a finished old ending on to stage 8)
    loadSave(TOTAL_LEVELS),
  );
  // Save slots: which slot is active, plus a counter to refresh the slot cards after changes
  const [activeSlot, setActiveSlotState] = useState<number>(() => getActiveSlot());
  const [slotsTick, setSlotsTick] = useState(0);
  const saveRef = useRef<SaveData | null>(saveData);
  const abilitiesRef = useRef<LyraAbilities>(
    saveData?.abilities ?? {shield: false, light: false, heal: false, blade: false},
  );
  const persistSave = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSaveData(next);
    writeSave(next);
  }, []);
  const [isSfxMuted, setIsSfxMuted] = useState(
    () => saveData?.settings.sfxMuted ?? false,
  );
  const [isMusicMuted, setIsMusicMuted] = useState(
    () => saveData?.settings.musicMuted ?? false,
  );
  const [musicVolume, setMusicVolume] = useState(
    () => saveData?.settings.musicVolume ?? (getConfig('defaultMusicVolume') as number),
  );

  const [touchLayout, setTouchLayout] = useState<'buttons' | 'stick'>(
    () => saveData?.settings.touchLayout ?? 'buttons',
  );

  // Apply the saved SFX mute once, then keep settings saved when they change.
  const sfxAppliedRef = useRef(false);
  useEffect(() => {
    if (!sfxAppliedRef.current) {
      sfxAppliedRef.current = true;
      if (isSfxMuted) gameAudio.setMuted(true);
    }
    const cur = saveRef.current ?? newSave();
    const s = cur.settings;
    if (
      s.musicMuted === isMusicMuted &&
      s.sfxMuted === isSfxMuted &&
      s.musicVolume === musicVolume &&
      s.touchLayout === touchLayout &&
      saveRef.current
    ) {
      return;
    }
    persistSave({
      ...cur,
      settings: {
        musicMuted: isMusicMuted,
        sfxMuted: isSfxMuted,
        musicVolume,
        touchLayout,
      },
    });
  }, [isMusicMuted, isSfxMuted, musicVolume, touchLayout, persistSave]);
  const [assistOn, setAssistOn] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  useEffect(() => {
    const onResize = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  const [activeDialogue, setActiveDialogue] = useState<DialogueSequence | null>(
    null,
  );
  const [stageBanner, setStageBanner] = useState<{
    key: number;
    text: string;
  } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const activeDialogueRef = useRef<DialogueSequence | null>(activeDialogue);
  activeDialogueRef.current = activeDialogue;

  // Reset touch inputs whenever status, dialogue state, pad visibility, or pause menu changes
  useTouchReset(
    touchRef,
    `${gameState.status}:${activeDialogue?.context ?? 'none'}`,
    showTouchControls,
    isGameMenuOpen,
  );

  // --- PERSISTENT RECORDS & RESONANCE RANK STATE ---
  const [bestScore, setBestScore] = useState<number>(() =>
    readStoredNumber(STORAGE_KEYS.bestScore, 0),
  );
  const [bestChain, setBestChain] = useState<number>(() =>
    readStoredNumber(STORAGE_KEYS.maxChain, 0),
  );
  const [stageRecords, setStageRecords] = useState<StageRecordsMap>(() =>
    loadStageRecords(),
  );
  const [lastClearSummary, setLastClearSummary] = useState<{
    rank: ResonanceRank;
    scorePct: number;
    parTime: number;
    stageScore: number;
    clearTime: number;
    maxChain: number;
    shardsCollected: number;
    totalShards: number;
    livesRemaining: number;
  } | null>(null);

  const [hud, setHud] = useState<HudTelemetry>(() => ({
    lives: getConfig('startingLives'),
    maxLives: getConfig('startingLives'),
    dashReady: true,
    surgeChain: 0,
    maxChain: 0,
    shardsCollected: 0,
    totalShards: LEVELS[0].shards.length,
    stageTime: 0,
    stageCode: LEVELS[0].code,
    stageName: LEVELS[0].name,
    anchored: false,
    bannerText: null,
    ward: -1,
    light: -1,
    heal: -1,
    blade: -1,
    wardActive: false,
    bossHp: -1,
    bossMax: 0,
    bossPhase: 1,
    bossMode: 'enter',
  }));

  // --- KEYFRAME ANIMATIONS (Title Ambience + 1.8s Stage Banner) ---
  useEffect(() => {
    // Fonts (Silkscreen + Space Grotesk) are bundled locally via @fontsource
    // in index.tsx, so the game needs no internet connection for them.
    const styleId = 'lyra-zephyrus-keyframes';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @keyframes lzTitleFloat {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.35; }
          50% { transform: translateY(-10px) scale(1.25); opacity: 0.95; }
        }
        @keyframes lzWindSweep {
          0% { transform: translateX(-35%); opacity: 0; }
          30% { opacity: 0.38; }
          70% { opacity: 0.32; }
          100% { transform: translateX(35%); opacity: 0; }
        }
        @keyframes lzStageBanner {
          0% { opacity: 0; transform: translate(-50%, -6px); }
          14% { opacity: 1; transform: translate(-50%, 0px); }
          74% { opacity: 1; transform: translate(-50%, 0px); }
          100% { opacity: 0; transform: translate(-50%, -4px); }
        }
      `;
      document.head.appendChild(style);
    }
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  // --- EXTRA KEYBOARD TRACKING (Shift/K dash, J/E/F pulse, Q/L anchor, R reset, P pause) ---
  const extraKeysRef = useRef({
    dashHeld: false,
    dashEdge: false,
    pulseEdge: false,
    anchorEdge: false,
    wardEdge: false,
    lightEdge: false,
    healEdge: false,
    sliceEdge: false,
    resetEdge: false,
    pauseEdge: false,
  });

  // Pointer event queue for direct canvas Left-Click / Touch Tap (Pulse) & Right-Click (Anchor)
  const pointerQueueRef = useRef<
    Array<{kind: 'pulse' | 'anchor'; vx: number; vy: number}>
  >([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;
      const key = e.key.toLowerCase();
      if (code === 'ShiftLeft' || code === 'ShiftRight' || key === 'k') {
        extraKeysRef.current.dashHeld = true;
        extraKeysRef.current.dashEdge = true;
      } else if (key === 'j' || key === 'e' || key === 'f') {
        extraKeysRef.current.pulseEdge = true;
      } else if (key === 'q' || key === 'l') {
        extraKeysRef.current.anchorEdge = true;
      } else if (key === 'c') {
        extraKeysRef.current.wardEdge = true;
      } else if (key === 'v') {
        extraKeysRef.current.lightEdge = true;
      } else if (key === 'h') {
        extraKeysRef.current.healEdge = true;
      } else if (key === 'x' || key === 'z') {
        extraKeysRef.current.sliceEdge = true;
      } else if (key === 'r') {
        extraKeysRef.current.resetEdge = true;
      } else if (key === 'p') {
        extraKeysRef.current.pauseEdge = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (code === 'ShiftLeft' || code === 'ShiftRight' || key === 'k') {
        extraKeysRef.current.dashHeld = false;
      }
    };
    const onBlur = () => {
      extraKeysRef.current.dashHeld = false;
      extraKeysRef.current.dashEdge = false;
      extraKeysRef.current.pulseEdge = false;
      extraKeysRef.current.anchorEdge = false;
      extraKeysRef.current.wardEdge = false;
      extraKeysRef.current.lightEdge = false;
      extraKeysRef.current.healEdge = false;
      extraKeysRef.current.sliceEdge = false;
      extraKeysRef.current.resetEdge = false;
      extraKeysRef.current.pauseEdge = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // --- LEVEL SCORE TRACKING & BACK KEY HANDSHAKE ---
  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.score > bestScore) {
      setBestScore(gameState.score);
      writeStoredNumber(STORAGE_KEYS.bestScore, gameState.score);
    }
  }, [gameState.score, bestScore]);

  // Audio stingers tied to terminal game statuses
  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    } else if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'LEVEL_COMPLETE') {
      gameAudio.playLevelUpStinger();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' || isGameMenuOpen || isHowToPlayOpen;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status, isGameMenuOpen, isHowToPlayOpen]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // --- SIMULATION STATE REF ---
  const createSimForLevel = useCallback(
    (levelNum: number): SimState => {
      const clampedIdx = clamp(levelNum, 1, TOTAL_LEVELS) - 1;
      const lvl = LEVELS[clampedIdx] ?? LEVELS[0];
      const maxLives = getConfig('startingLives');
      const maxTune = getConfig('crystalTuneDuration');
      const maxAnchor = getConfig('anchorDuration');

      // Moving platforms get their own copy so we can change x/y while playing
      const movers: SimState['movers'] = [];
      const platCopies = lvl.platforms.map((pl) => {
        if (!pl.move) return pl;
        const copy = {...pl};
        movers.push({plat: copy, bx: pl.x, by: pl.y});
        return copy;
      });
      const bossDef = lvl.boss;
      return {
        levelData: {...lvl, platforms: platCopies},
        movers,
        healCooldown: 0,
        sliceCooldown: 0,
        sliceFreeze: 0,
        comboStep: 0,
        comboWindow: 0,
        slashes: [],
        windWaves: [],
        cutVines: {},
        broken: {},
        crystalSurge: false,
        pendingCrystalSurge: false,
        bossWarningCooldown: 0,
        boss: bossDef
          ? {
              x: bossDef.x,
              y: -50,
              hp: bossDef.hp,
              maxHp: bossDef.hp,
              mode: 'enter' as const,
              timer: 2.6,
              volleysDone: 0,
              pillars: [],
              flash: 0,
              targetX: bossDef.x,
              openSide: 1 as const,
              phase: 1 as const,
              deflect: 0,
              grace: 0,
              ptimer: 99,
              seed: 1,
            }
          : null,
        time: 0,
        stageTime: 0,
        px: lvl.spawn.x,
        py: lvl.spawn.y,
        vx: 0,
        vy: 0,
        facingRight: true,
        isGrounded: false,
        wasGrounded: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        dashBufferTimer: 0,
        dashAvailable: true,
        dashTimer: 0,
        dashCooldown: 0,
        dashDirX: 1,
        dashDirY: 0,
        isSurgeDash: false,
        surgeChain: 0,
        maxChain: 0,
        hitStopFrames: 0,
        pendingSurgeDirX: 1,
        pendingSurgeDirY: -0.35,
        pendingSurgeOriginX: lvl.spawn.x,
        pendingSurgeOriginY: lvl.spawn.y,
        hurtTimer: 0,
        invulnTimer: 0,
        lives: maxLives,
        animState: {currentAction: 'idle', currentFrame: 0, timer: 0},
        moveSmoothX: 0,
        respawnX: lvl.spawn.x,
        respawnY: lvl.spawn.y,
        activatedCheckpoints: {},
        lyraX: lvl.spawn.x - 18,
        lyraY: lvl.spawn.y - 8,
        lyraTargetX: lvl.spawn.x - 18,
        lyraTargetY: lvl.spawn.y - 8,
        lyraAnchored: false,
        lyraAnchorX: lvl.spawn.x,
        lyraAnchorY: lvl.spawn.y,
        lyraAnchorTimer: 0,
        lyraMaxAnchor: maxAnchor,
        pulseCooldown: 0,
        shieldTimer: 0,
        shieldCooldown: 0,
        lightTimer: 0,
        lightCooldown: 0,
        crumbles: {},
        nextPulseId: 1,
        pulses: [],
        ghostTimers: {},
        crystals: lvl.crystals.map((c) => ({
          id: c.id,
          x: c.x,
          y: c.y,
          tunedTimer: 0,
          maxTune,
          retriggerCooldown: 0,
        })),
        collectedShards: {},
        shardStreak: 0,
        shardStreakTimer: 0,
        sentinels: lvl.sentinels.map((s, idx) => ({
          id: s.id,
          x: s.x,
          baseY: s.y,
          y: s.y,
          minX: s.minX,
          maxX: s.maxX,
          speed: s.speed,
          dir: idx % 2 === 0 ? 1 : -1,
          bobAmp: s.bobAmp ?? 5,
          phase: idx * 1.4,
        })),
        camX: clamp(lvl.spawn.x - canvasWidth * 0.35, 0, Math.max(0, lvl.width - canvasWidth)),
        camY: clamp(lvl.spawn.y - canvasHeight * 0.55, 0, Math.max(0, lvl.height - canvasHeight)),
        shakeTimer: 0,
        shakeIntensity: 0,
        chromaticTimer: 0,
        flashAlpha: 0,
        flashColor: THEME.zephyrusHighlight,
        particles: [],
        popups: [],
        tethers: [],
        ambientMotes: createAmbientMotes(lvl),
        dustAccum: 0,
        ribbons: [],
        afterimages: [],
        afterimageAccum: 0,
        cursorX: canvasWidth * 0.55,
        cursorY: canvasHeight * 0.45,
        cursorActive: false,
        bannerTimer: 2.6,
        bannerText: `${lvl.code} — ${lvl.name.toUpperCase()}`,
        stageCompleted: false,
        hudSyncAccum: 0,
      };
    },
    [canvasWidth, canvasHeight],
  );

  const simRef = useRef<SimState>(createSimForLevel(startLevel));
  // Cached tinted copies of the sentinel art for the boss (made once, then reused)
  const bossSpriteRef = useRef<Record<string, HTMLCanvasElement>>({});
  const lastJumpHeldRef = useRef(false);

  // Sync HUD helper
  const syncHudFromSim = useCallback((sim: SimState) => {
    const collectedCount = Object.keys(sim.collectedShards).length;
    setHud({
      lives: sim.lives,
      maxLives: getConfig('startingLives'),
      dashReady: sim.dashAvailable,
      surgeChain: sim.surgeChain,
      maxChain: sim.maxChain,
      shardsCollected: collectedCount,
      totalShards: sim.levelData.shards.length,
      stageTime: sim.stageTime,
      stageCode: sim.levelData.code,
      stageName: sim.levelData.name,
      anchored: sim.lyraAnchored,
      bannerText: sim.bannerTimer > 0 ? sim.bannerText : null,
      ward: !abilitiesRef.current.shield
        ? -1
        : sim.shieldCooldown <= 0
          ? 1
          : 1 - sim.shieldCooldown / WARD_COOLDOWN,
      light: !abilitiesRef.current.light
        ? -1
        : sim.lightCooldown <= 0
          ? 1
          : 1 - sim.lightCooldown / LIGHT_COOLDOWN,
      heal: !abilitiesRef.current.heal
        ? -1
        : sim.healCooldown <= 0
          ? 1
          : 1 - sim.healCooldown / HEAL_COOLDOWN,
      blade: !abilitiesRef.current.blade ? -1 : sim.sliceCooldown <= 0 ? 1 : 1 - sim.sliceCooldown / SLICE_COOLDOWN,
      wardActive: sim.shieldTimer > 0,
      bossHp: sim.boss ? sim.boss.hp : -1,
      bossMax: sim.boss ? sim.boss.maxHp : 0,
      bossPhase: sim.boss ? sim.boss.phase : 1,
      bossMode: sim.boss ? sim.boss.mode : 'dead',
    });
  }, []);

  // Test hook: add ?debug to the URL to inspect the simulation from the console.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as any).__dbg = {
        get sim() {
          return simRef.current;
        },
        get game() {
          return gameStateRef.current;
        },
      };
    }
  }, []);

  // --- STAGE TITLE CARD BANNER (1.8s Crisp Pixel Fade) ---
  const clearStageBanner = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setStageBanner(null);
  }, []);

  const triggerStageBanner = useCallback(
    (lvl: LevelData) => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      const text = `STAGE ${String(lvl.index).padStart(2, '0')} — ${lvl.name.toUpperCase()}`;
      setStageBanner({key: Date.now(), text});
      bannerTimerRef.current = window.setTimeout(() => {
        setStageBanner(null);
        bannerTimerRef.current = null;
      }, 1800);
    },
    [],
  );

  // --- CENTRALIZED RUN CONTROL ---
  const startRun = useCallback(
    (level: number, score: number, options?: {playDialogue?: boolean}) => {
      const clampedLevel = clamp(level, 1, TOTAL_LEVELS);
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;

      const freshSim = createSimForLevel(clampedLevel);
      freshSim.bannerTimer = 0;
      simRef.current = freshSim;
      pointerQueueRef.current = [];
      lastJumpHeldRef.current = false;
      extraKeysRef.current.dashEdge = false;
      extraKeysRef.current.pulseEdge = false;
      extraKeysRef.current.anchorEdge = false;
      extraKeysRef.current.wardEdge = false;
      extraKeysRef.current.lightEdge = false;
      extraKeysRef.current.healEdge = false;
      extraKeysRef.current.sliceEdge = false;
      extraKeysRef.current.resetEdge = false;
      extraKeysRef.current.pauseEdge = false;

      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setLastClearSummary(null);
      clearStageBanner();

      if (options?.playDialogue) {
        setActiveDialogue(getIntroDialogueForLevel(clampedLevel));
      } else {
        setActiveDialogue(null);
        triggerStageBanner(freshSim.levelData);
      }

      setGameState({
        status: 'PLAYING',
        level: clampedLevel,
        score,
        lives: freshSim.lives,
      });
      syncHudFromSim(freshSim);

      gameAudio.resume();
      if (sdk) {
        sdk.startGame();
      }
    },
    [createSimForLevel, sdk, syncHudFromSim, clearStageBanner, triggerStageBanner],
  );

  const initGame = useCallback(
    (playDialogue = false) => {
      if (persistenceEnabled && !runWonRef.current) {
        startRun(gameStateRef.current.level, levelStartScoreRef.current, {
          playDialogue,
        });
      } else {
        startRun(1, 0, {playDialogue});
      }
    },
    [startRun, persistenceEnabled],
  );

  const resetGame = useCallback(() => {
    startRun(1, 0, {playDialogue: true});
  }, [startRun]);

  const startNewGame = useCallback(() => {
    const cur = saveRef.current;
    const fresh = newSave(
      cur?.settings ?? {
        musicMuted: isMusicMuted,
        sfxMuted: isSfxMuted,
        musicVolume,
        touchLayout,
      },
    );
    abilitiesRef.current = fresh.abilities;
    persistSave(fresh);
    startRun(1, 0, {playDialogue: true});
  }, [startRun, persistSave, isMusicMuted, isSfxMuted, musicVolume, touchLayout]);

  // Switch to another save slot: load its save + its stage ranks
  const chooseSlot = useCallback((n: number) => {
    setActiveSlot(n);
    setActiveSlotState(n);
    const sd = loadSave(TOTAL_LEVELS);
    saveRef.current = sd;
    setSaveData(sd);
    abilitiesRef.current = sd?.abilities ?? {shield: false, light: false, heal: false, blade: false};
    setStageRecords(loadStageRecords());
    setSlotsTick((t) => t + 1);
  }, []);

  // Erase a slot (the title screen asks "are you sure?" first)
  const eraseSlot = useCallback((n: number) => {
    deleteSlot(n);
    if (n === getActiveSlot()) {
      saveRef.current = null;
      setSaveData(null);
      abilitiesRef.current = {shield: false, light: false, heal: false, blade: false};
      setStageRecords({});
    }
    setSlotsTick((t) => t + 1);
  }, []);

  const continueGame = useCallback(() => {
    const cur = saveRef.current;
    if (!cur) {
      startNewGame();
      return;
    }
    abilitiesRef.current = cur.abilities;
    startRun(cur.currentStage, 0, {playDialogue: true});
  }, [startRun, startNewGame]);

  const selectStage = useCallback(
    (stageIndex: number) => {
      const cur = saveRef.current;
      if (stageIndex > (cur?.maxStage ?? 1)) return;
      abilitiesRef.current = cur?.abilities ?? {shield: false, light: false, heal: false, blade: false};
      startRun(stageIndex, 0, {playDialogue: true});
    },
    [startRun],
  );

  const advanceToNextStage = useCallback(() => {
    const nextLevel = Math.min(gameStateRef.current.level + 1, TOTAL_LEVELS);
    startRun(nextLevel, gameStateRef.current.score, {playDialogue: true});
  }, [startRun]);

  const returnToTitleScreen = useCallback(() => {
    clearStageBanner();
    setActiveDialogue(null);
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setGameState((prev) => ({...prev, status: 'START'}));
  }, [clearStageBanner]);

  const handleDialogueComplete = useCallback(() => {
    const finishedContext = activeDialogueRef.current?.context;
    setActiveDialogue(null);
    // Prevent Space/Enter/Shift dialogue advance keys from bleeding into frame 1 jump/dash
    extraKeysRef.current.dashEdge = false;
    extraKeysRef.current.pulseEdge = false;
    extraKeysRef.current.anchorEdge = false;
    pointerQueueRef.current = [];
    lastJumpHeldRef.current = true;

    if (finishedContext && finishedContext.startsWith('stage')) {
      triggerStageBanner(simRef.current.levelData);
    }
  }, [triggerStageBanner]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      assetsReady &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, assetsReady]);

  // --- CANVAS POINTER HANDLERS (Harmonic Pulse on Left Click/Tap, Anchor on Right Click) ---
  const mapClientToVirtual = useCallback(
    (clientX: number, clientY: number): {vx: number; vy: number} | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const vx = clamp(((clientX - rect.left) / rect.width) * canvasWidth, 0, canvasWidth);
      const vy = clamp(((clientY - rect.top) / rect.height) * canvasHeight, 0, canvasHeight);
      return {vx, vy};
    },
    [canvasWidth, canvasHeight],
  );

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        activeDialogueRef.current !== null ||
        isGameMenuOpenRef.current ||
        isHowToPlayOpenRef.current
      ) {
        return;
      }
      const pos = mapClientToVirtual(e.clientX, e.clientY);
      if (!pos) return;
      simRef.current.cursorX = pos.vx;
      simRef.current.cursorY = pos.vy;
      simRef.current.cursorActive = e.pointerType === 'mouse';

      if (e.button === 2) {
        pointerQueueRef.current.push({kind: 'anchor', vx: pos.vx, vy: pos.vy});
      } else {
        pointerQueueRef.current.push({kind: 'pulse', vx: pos.vx, vy: pos.vy});
      }
    },
    [mapClientToVirtual],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType !== 'mouse') return;
      const pos = mapClientToVirtual(e.clientX, e.clientY);
      if (!pos) return;
      simRef.current.cursorX = pos.vx;
      simRef.current.cursorY = pos.vy;
      simRef.current.cursorActive = true;
    },
    [mapClientToVirtual],
  );

  // --- PARTICLE, POPUP & TETHER SPAWN HELPERS ---
  const spawnBurst = (
    sim: SimState,
    x: number,
    y: number,
    count: number,
    colors: string[],
    speedMin: number,
    speedMax: number,
    life = 0.35,
  ) => {
    for (let i = 0; i < count; i++) {
      if (sim.particles.length > 240) break;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      sim.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life,
        maxLife: life,
        size: Math.random() > 0.45 ? 2 : 1,
        color: colors[i % colors.length],
      });
    }
  };

  const spawnPopup = (
    sim: SimState,
    x: number,
    y: number,
    text: string,
    color: string = THEME.starlightCyan,
    life = 0.72,
  ) => {
    if (sim.popups.length >= 16) sim.popups.shift();
    sim.popups.push({
      x,
      y,
      vy: -22,
      text,
      color,
      life,
      maxLife: life,
    });
  };

  const spawnTether = (
    sim: SimState,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string = THEME.starlightCyan,
  ) => {
    if (sim.tethers.length >= 16) sim.tethers.shift();
    sim.tethers.push({x0, y0, x1, y1, life: 0.28, maxLife: 0.28, color});
  };

  // --- CAST LYRA HARMONIC PULSE ---
  const castHarmonicPulse = (sim: SimState, worldX: number, worldY: number) => {
    if (sim.pulseCooldown > 0) return;
    const assist = assistOnRef.current;
    const maxRadius = getConfig('pulseMaxRadius') * (assist ? 1.24 : 1.0);
    const pulseDur = getConfig('pulseDuration');
    const ghostDur = getConfig('ghostSolidDuration') * (assist ? 1.22 : 1.0);
    const crystalDur = getConfig('crystalTuneDuration') * (assist ? 1.24 : 1.0);

    const ox = sim.lyraAnchored ? sim.lyraAnchorX : worldX;
    const oy = sim.lyraAnchored ? sim.lyraAnchorY : worldY;

    sim.lyraTargetX = ox;
    sim.lyraTargetY = oy;
    sim.pulseCooldown = getConfig('pulseCooldown');
    sim.pulses.push({
      id: sim.nextPulseId++,
      x: ox,
      y: oy,
      radius: 6,
      maxRadius,
      age: 0,
      duration: pulseDur,
      surged: false,
    });

    playHarmonicPulseChime();
    spawnBurst(
      sim,
      ox,
      oy,
      10,
      [THEME.starlightCyan, THEME.lyraPurple, THEME.zephyrusHighlight],
      28,
      78,
      0.32,
    );

    // Immediately solidify any ghost platforms & tune crystals within pulse reach
    for (const p of sim.levelData.platforms) {
      if (!p.harmonic) continue;
      const closestX = clamp(ox, p.x, p.x + p.w);
      const closestY = clamp(oy, p.y, p.y + p.h);
      if (Math.hypot(ox - closestX, oy - closestY) <= maxRadius * 0.55) {
        const wasOffline = (sim.ghostTimers[p.id] ?? 0) <= 0.1;
        sim.ghostTimers[p.id] = Math.max(sim.ghostTimers[p.id] ?? 0, ghostDur);
        if (wasOffline) {
          spawnTether(sim, ox, oy, p.x + p.w / 2, p.y + p.h / 2, THEME.lyraPurple);
        }
      }
    }
    let tunedAny = false;
    for (const c of sim.crystals) {
      if (Math.hypot(ox - c.x, oy - c.y) <= maxRadius * 0.6) {
        if (c.tunedTimer <= 0) {
          tunedAny = true;
          const pts = getConfig('crystalTuneScore');
          setGameState((prev) => ({
            ...prev,
            score: prev.score + pts,
          }));
          spawnPopup(sim, c.x, c.y - 14, `+${pts} TUNED`, THEME.starlightCyan);
        }
        spawnTether(sim, ox, oy, c.x, c.y, THEME.starlightCyan);
        c.tunedTimer = crystalDur;
        c.maxTune = crystalDur;
      }
    }
    if (tunedAny) {
      gameAudio.playPowerupChime();
    }
  };

  // --- TOGGLE LYRA CONSTELLATION ANCHOR ---
  const toggleLyraAnchor = (sim: SimState, worldX: number, worldY: number) => {
    if (sim.lyraAnchored) {
      sim.lyraAnchored = false;
      sim.lyraAnchorTimer = 0;
      gameAudio.playCrispClick();
      spawnBurst(sim, sim.lyraX, sim.lyraY, 6, [THEME.lyraPurple, THEME.starlightCyan], 20, 50, 0.25);
    } else {
      const anchorDur = getConfig('anchorDuration') * (assistOnRef.current ? 1.25 : 1.0);
      sim.lyraAnchored = true;
      sim.lyraAnchorX = clamp(worldX, 12, sim.levelData.width - 12);
      sim.lyraAnchorY = clamp(worldY, 12, sim.levelData.height - 12);
      sim.lyraAnchorTimer = anchorDur;
      sim.lyraMaxAnchor = anchorDur;
      sim.lyraTargetX = sim.lyraAnchorX;
      sim.lyraTargetY = sim.lyraAnchorY;
      gameAudio.playGeneralShieldPickup();
      spawnBurst(
        sim,
        sim.lyraAnchorX,
        sim.lyraAnchorY,
        12,
        [THEME.starlightCyan, THEME.lyraPurple, THEME.zephyrusEmerald],
        30,
        80,
        0.35,
      );
    }
  };

  // --- DAMAGE & CHECKPOINT RESPAWN ---
  const damagePlayer = (sim: SimState, fellInAbyss = false) => {
    if (sim.stageCompleted) return;
    if (!fellInAbyss && sim.invulnTimer > 0) return;

    // Starlight Ward soaks one hit (it can't save you from the abyss)
    if (!fellInAbyss && sim.shieldTimer > 0) {
      sim.shieldTimer = 0;
      sim.invulnTimer = 0.9;
      sim.vy = Math.min(sim.vy, -190);
      sim.flashColor = THEME.starlightCyan;
      sim.flashAlpha = 0.25;
      gameAudio.playShieldBlock();
      spawnPopup(
        sim,
        sim.px + getConfig('playerHitboxWidth') / 2,
        sim.py - 8,
        'WARDED!',
        THEME.starlightCyan,
      );
      spawnBurst(
        sim,
        sim.px + getConfig('playerHitboxWidth') / 2,
        sim.py + getConfig('playerHitboxHeight') / 2,
        18,
        [THEME.starlightCyan, THEME.lyraPurple, THEME.zephyrusHighlight],
        40,
        120,
        0.45,
      );
      return;
    }

    sim.lives = Math.max(0, sim.lives - 1);
    sim.surgeChain = 0;
    sim.dashTimer = 0;
    sim.hitStopFrames = 0;
    sim.shakeTimer = 0.24;
    sim.shakeIntensity = 4;
    sim.flashColor = THEME.hazardBright;
    sim.flashAlpha = 0.32;
    gameAudio.playGeneralDamage();

    const pW = getConfig('playerHitboxWidth');
    const pH = getConfig('playerHitboxHeight');
    spawnBurst(
      sim,
      sim.px + pW / 2,
      sim.py + pH / 2,
      16,
      [THEME.hazardBright, THEME.hazardDark, THEME.zephyrusHighlight],
      45,
      125,
      0.42,
    );

    if (sim.lives <= 0) {
      setGameState((prev) => ({
        ...prev,
        lives: 0,
        status: 'GAME_OVER',
      }));
      syncHudFromSim(sim);
      return;
    }

    // Respawn cleanly at latest activated checkpoint
    sim.px = sim.respawnX;
    sim.py = sim.respawnY;
    sim.vx = 0;
    sim.vy = 0;
    sim.dashAvailable = true;
    sim.hurtTimer = 0.42;
    sim.invulnTimer = getConfig('invulnDuration');
    sim.animState = {currentAction: 'hurt', currentFrame: 0, timer: 0};
    setGameState((prev) => ({...prev, lives: sim.lives}));
    syncHudFromSim(sim);
  };

  // --- LYRA ABILITIES (unlocked as the story goes on) ---
  const castWard = (sim: SimState) => {
    if (!abilitiesRef.current.shield || sim.shieldCooldown > 0 || sim.stageCompleted) return;
    sim.shieldTimer = WARD_DURATION;
    sim.shieldCooldown = WARD_COOLDOWN;
    gameAudio.playGeneralShieldPickup();
    spawnPopup(
      sim,
      sim.px + getConfig('playerHitboxWidth') / 2,
      sim.py - 8,
      'STARLIGHT WARD',
      THEME.starlightCyan,
    );
    spawnBurst(
      sim,
      sim.px + getConfig('playerHitboxWidth') / 2,
      sim.py + getConfig('playerHitboxHeight') / 2,
      12,
      [THEME.starlightCyan, THEME.lyraPurple],
      20,
      80,
      0.4,
    );
  };

  // Lyra's Heal: gives back one heart, then needs HEAL_COOLDOWN seconds to recharge.
  // If your hearts are already full nothing is spent (so you never waste it by accident).
  const castHeal = (sim: SimState) => {
    if (!abilitiesRef.current.heal || sim.healCooldown > 0 || sim.stageCompleted) return;
    const maxLives = getConfig('startingLives');
    if (sim.lives >= maxLives) {
      sim.flashColor = THEME.lyraPurple;
      sim.flashAlpha = 0.06;
      spawnPopup(sim, sim.px + getConfig('playerHitboxWidth') / 2, sim.py - 8, 'FULL HEARTS', THEME.lyraPurple, 0.55);
      return;
    }
    sim.lives = Math.min(maxLives, sim.lives + 1);
    sim.healCooldown = HEAL_COOLDOWN;
    setGameState((prev) => ({...prev, lives: sim.lives}));
    gameAudio.playPowerupChime();
    sim.flashColor = THEME.zephyrusEmerald;
    sim.flashAlpha = 0.22;
    const hx = sim.px + getConfig('playerHitboxWidth') / 2;
    const hy = sim.py + getConfig('playerHitboxHeight') / 2;
    spawnPopup(sim, hx, sim.py - 8, '+1 HEART MENDED', THEME.zephyrusHighlight);
    spawnBurst(sim, hx, hy, 16, [THEME.zephyrusEmerald, THEME.zephyrusHighlight, THEME.lyraPurple], 20, 70, 0.6);
    spawnBurst(sim, sim.lyraX, sim.lyraY, 8, [THEME.starlightCyan, THEME.zephyrusHighlight], 10, 40, 0.5);
    syncHudFromSim(sim);
  };

  // Shared Wind Blade hit check for both melee crescent arc and traveling Wind-Wave projectile
  const applyBladeRectHit = (
    sim: SimState,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    cx: number,
    cy: number,
    dir: 1 | -1,
    isWave: boolean,
  ): boolean => {
    let hit = false;
    // 1. Cut Void Sentinels in box/arc
    const senW = getConfig('assetSentinelWidth');
    const senH = getConfig('assetSentinelHeight');
    sim.sentinels = sim.sentinels.filter((sen) => {
      if (rectsOverlap(rx, ry, rw, rh, sen.x - senW * 0.45, sen.y - senH * 0.45, senW * 0.9, senH * 0.9)) {
        spawnBurst(
          sim,
          sen.x,
          sen.y,
          18,
          [THEME.zephyrusEmerald, THEME.zephyrusHighlight, '#FFFFFF', THEME.hazardBright],
          40,
          150,
          0.5,
        );
        const pts = isWave ? 100 : 75;
        setGameState((prev) => ({...prev, score: prev.score + pts}));
        spawnPopup(sim, sen.x, sen.y - 10, `+${pts} SLICE!`, THEME.zephyrusHighlight);
        playSentinelSlice();
        hit = true;
        return false;
      }
      return true;
    });

    // 2. Shatter Crystal Walls
    for (const p of sim.levelData.platforms) {
      if (!p.breakable || sim.broken[p.id]) continue;
      if (rectsOverlap(rx, ry, rw, rh, p.x, p.y, p.w, p.h)) {
        sim.broken[p.id] = true;
        hit = true;
        setGameState((prev) => ({...prev, score: prev.score + 50}));
        spawnPopup(sim, p.x + p.w / 2, p.y + 12, '+50 SHATTER!', THEME.starlightCyan);
        playCrystalShatter();
        for (let k = 0; k < 7; k++) {
          spawnBurst(
            sim,
            p.x + p.w / 2,
            p.y + (p.h * (k + 0.5)) / 7,
            3,
            [THEME.starlightCyan, THEME.lyraPurple, THEME.zephyrusHighlight],
            30,
            120,
            0.55,
          );
        }
      }
    }

    // 3. Snip hanging vines in decor
    const decor = sim.levelData.decor ?? [];
    for (let idx = 0; idx < decor.length; idx++) {
      const d = decor[idx];
      if (d.kind !== 'vines') continue;
      const curLen = sim.cutVines[idx] ?? (d.h ?? 14);
      if (curLen <= 5) continue;
      if (rectsOverlap(rx, ry, rw, rh, d.x - 4, d.y, 8, curLen)) {
        const nextLen = Math.max(3, Math.floor((cy - d.y) * 0.45));
        if (nextLen < curLen) {
          sim.cutVines[idx] = Math.min(4, nextLen);
          playVineSnip();
          spawnBurst(
            sim,
            d.x,
            d.y + curLen * 0.65,
            6,
            [THEME.zephyrusEmerald, THEME.zephyrusHighlight, THEME.zephyrusJade],
            14,
            52,
            0.45,
          );
        }
      }
    }

    // 4. Tiny feedback spark if swinging at Crown Warden (reminds player Crystal Surge breaks Warden armor)
    if (sim.boss && sim.boss.mode !== 'dead' && sim.bossWarningCooldown <= 0) {
      if (rectsOverlap(rx, ry, rw, rh, sim.boss.x - 32, sim.boss.y - 24, 64, 48)) {
        sim.bossWarningCooldown = 1.2;
        sim.boss.deflect = Math.max(sim.boss.deflect, 0.25);
        spawnBurst(sim, sim.boss.x - dir * 18, sim.boss.y, 6, [THEME.lyraPurple, THEME.starlightCyan], 20, 60, 0.25);
        spawnPopup(
          sim,
          sim.boss.x,
          sim.boss.y - 34,
          sim.boss.mode === 'open' ? 'CRYSTAL SURGE CORE!' : 'SHIELDED!',
          THEME.lyraPurple,
          0.9,
        );
      }
    }
    return hit;
  };

  // Zephyrus's Wind Blade: 3-step combo crescent slash; 3rd hit launches a traveling Wind Wave!
  const castSlice = (sim: SimState) => {
    if (!abilitiesRef.current.blade || sim.sliceCooldown > 0 || sim.stageCompleted || sim.hitStopFrames > 0) return;
    const pW = getConfig('playerHitboxWidth');
    const pH = getConfig('playerHitboxHeight');
    const dir: 1 | -1 = sim.facingRight ? 1 : -1;
    const cx = sim.px + pW / 2;
    const cy = sim.py + pH / 2;

    const step: 0 | 1 | 2 = sim.comboWindow > 0 ? sim.comboStep : 0;
    sim.comboStep = ((step + 1) % 3) as 0 | 1 | 2;
    sim.comboWindow = 0.68;
    sim.sliceCooldown = step === 2 ? SLICE_COOLDOWN * 1.15 : SLICE_COOLDOWN * 0.82;
    sim.slashes.push({t: 0, dir, step});
    if (sim.slashes.length > 4) sim.slashes.shift();
    sim.animState = {currentAction: 'slash', currentFrame: 0, timer: 0};
    playWindBladeCombo(step);

    // Wind-leaf sparks along the arc
    const arcRadius = step === 2 ? SLICE_RADIUS + 6 : SLICE_RADIUS;
    for (let i = 0; i < (step === 2 ? 6 : 4); i++) {
      const th = ((-70 + i * 32) * Math.PI) / 180;
      spawnBurst(
        sim,
        cx + dir * (arcRadius * Math.cos(th)),
        cy + arcRadius * Math.sin(th),
        2,
        [THEME.zephyrusEmerald, THEME.zephyrusHighlight, '#E8FFF2'],
        20,
        step === 2 ? 95 : 70,
        0.32,
      );
    }

    // 3rd combo hit: unleash a traveling Wind-Wave Crescent projectile!
    if (step === 2) {
      sim.windWaves.push({
        x: cx + dir * 20,
        y: cy - 2,
        vx: dir * 245,
        life: 0.42,
        maxLife: 0.42,
        dir,
      });
      if (!sim.isGrounded) {
        // Tiny forward breeze float on finisher
        sim.vx += dir * 24;
      }
      spawnPopup(sim, cx + dir * 16, sim.py - 8, 'WIND WAVE!', THEME.zephyrusEmerald, 0.55);
    }

    const bx0 = dir > 0 ? cx - 4 : cx - arcRadius - 8;
    const hit = applyBladeRectHit(sim, bx0, cy - 36, arcRadius + 14, 66, cx, cy, dir, false);
    if (hit) {
      sim.sliceFreeze = 3; // tiny hit-stop (3 frames)
      sim.shakeTimer = 0.14;
      sim.shakeIntensity = 2.2;
      sim.flashColor = THEME.zephyrusEmerald;
      sim.flashAlpha = 0.24;
    }
    syncHudFromSim(sim);
  };

  const castLight = (sim: SimState) => {
    if (!abilitiesRef.current.light || sim.lightCooldown > 0 || sim.stageCompleted) return;
    sim.lightTimer = LIGHT_DURATION;
    sim.lightCooldown = LIGHT_COOLDOWN;
    const pcx = sim.px + getConfig('playerHitboxWidth') / 2;
    let revealed = 0;
    for (const p of sim.levelData.platforms) {
      if (!p.hidden) continue;
      if (Math.abs(p.x + p.w / 2 - pcx) < LIGHT_RADIUS) {
        sim.ghostTimers[p.id] = Math.max(sim.ghostTimers[p.id] ?? 0, LIGHT_DURATION);
        spawnTether(sim, sim.lyraX, sim.lyraY, p.x + p.w / 2, p.y + p.h / 2, THEME.starlightCyan);
        revealed += 1;
      }
    }
    if (revealed > 0) {
      spawnPopup(sim, pcx, sim.py - 10, `LUMEN SIGHT (${revealed})`, THEME.starlightCyan);
    }
    sim.flashColor = THEME.starlightCyan;
    sim.flashAlpha = 0.18;
    gameAudio.playPowerupChime();
  };

  // --- COMPUTE LIVE 8-WAY AIM VECTOR (Used for Gale Dash & Hit-Stop Aeolian Surge) ---
  const getLiveAimDirection = (sim: SimState): {dx: number; dy: number} => {
    const input = inputRef.current;
    const t = touchRef.current;
    const deadZone = getConfig('touchDeadZone');
    const expo = getConfig('touchSteerExpo');

    const gp = padRef.current;
    let ax =
      (input.actions.right || t.held.right || gp.right ? 1 : 0) -
      (input.actions.left || t.held.left || gp.left ? 1 : 0);
    let ay =
      (input.actions.down || gp.down ? 1 : 0) - (input.actions.up || gp.up ? 1 : 0);

    if (t.stickActive) {
      const shaped = shapeStick(t.stickX, t.stickY, deadZone, expo);
      if (Math.hypot(shaped.x, shaped.y) > 0.08) {
        ax = shaped.x;
        ay = shaped.y;
      }
    }

    const len = Math.hypot(ax, ay);
    if (len < 0.08) {
      return {dx: sim.facingRight ? 1 : -1, dy: 0};
    }

    // Snap keyboard cleanly to 8-way or keep analog touch precision
    if (!t.stickActive) {
      return {dx: ax / len, dy: ay / len};
    }

    // Gentle touch aim-assist cone toward nearby tuned crystal when using touch!
    let nx = ax / len;
    let ny = ay / len;
    if (t.usingTouch) {
      const pW = getConfig('playerHitboxWidth');
      const pH = getConfig('playerHitboxHeight');
      const pcx = sim.px + pW / 2;
      const pcy = sim.py + pH / 2;
      const coneRad = (getConfig('aimAssistDegrees') * Math.PI) / 180;
      const baseAngle = Math.atan2(ny, nx);
      let bestCrystal: RuntimeCrystal | null = null;
      let bestDist = 115;
      for (const c of sim.crystals) {
        if (c.tunedTimer <= 0 || c.retriggerCooldown > 0) continue;
        const d = Math.hypot(c.x - pcx, c.y - pcy);
        if (d < bestDist && d > 12) {
          const ang = Math.atan2(c.y - pcy, c.x - pcx);
          const diff = Math.abs(Math.atan2(Math.sin(ang - baseAngle), Math.cos(ang - baseAngle)));
          if (diff <= coneRad) {
            bestDist = d;
            bestCrystal = c;
          }
        }
      }
      if (bestCrystal) {
        const d = Math.hypot(bestCrystal.x - pcx, bestCrystal.y - pcy) || 1;
        nx = (bestCrystal.x - pcx) / d;
        ny = (bestCrystal.y - pcy) / d;
      }
    }
    return {dx: nx, dy: ny};
  };

  // --- THE CROWN WARDEN (boss) ---------------------------------------------
  // How the fight works (a small state machine, one `mode` at a time):
  //   enter   -> the Warden descends (no attacks yet)
  //   attack  -> it calls down light pillars: a faint column (telegraph), then a strike
  //   open    -> after its volleys its core glows. NOW surge through a tuned crystal into it!
  //   stagger -> it got hit: it reels back, pillars stop, you get a breather
  //   dying   -> final hit: explosions, then the goal portal appears
  // Only a *crystal* surge hurts it (pulse + dash through a tuned crystal).
  const BOSS_DRAW_W = 65; // sentinel art scaled up ~2.6x
  const BOSS_DRAW_H = 52;
  const bossPhaseOf = (hp: number): 1 | 2 | 3 => (hp > 4 ? 1 : hp > 2 ? 2 : 3);

  const spawnBossVolley = (sim: SimState, b: BossState, pcx: number, pcy: number) => {
    const def = sim.levelData.boss!;
    const onTower = pcy < 150 && (pcx < 72 || pcx > 408);
    const clampX = (x: number) => Math.max(def.pillarMinX, Math.min(def.pillarMaxX, x));
    const mk = (x: number, delay: number, tele: number, strike: number): BossPillar => ({
      x, age: -delay, tele, strike, hit: false,
    });
    if (b.phase === 1) {
      // Gentle: aim at where you stand, but only over the arena floor (towers stay safe)
      b.pillars.push(mk(clampX(pcx), 0, 1.3, 0.4));
    } else if (b.phase === 2) {
      // Two columns with a gap between; also punishes sitting still on a tower
      const x0 = onTower ? pcx : clampX(pcx);
      const dir = x0 < 240 ? 1 : -1;
      b.pillars.push(mk(x0, 0, 1.2, 0.4));
      if (!onTower) b.pillars.push(mk(clampX(x0 + dir * 72), 0, 1.2, 0.4));
    } else {
      // Three in a row, one after another, walking toward the middle
      const x0 = onTower ? pcx : clampX(pcx);
      const dir = x0 < 240 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const x = clampX(x0 + dir * 56 * i);
        if (i > 0 && b.pillars.some((q) => Math.abs(q.x - x) < 20)) continue;
        b.pillars.push(mk(i === 0 && onTower ? pcx : x, i * 0.38, 1.0, 0.3));
      }
    }
    let longest = 0;
    for (const q of b.pillars) longest = Math.max(longest, -q.age + q.tele + q.strike);
    b.timer = longest + 0.7;
    playBossTelegraphCue();
  };

  /** Runs the Warden for one frame. Returns true if the player was hurt (so the caller stops). */
  const updateBoss = (sim: SimState, dt: number, pW: number, pH: number): boolean => {
    const b = sim.boss;
    const def = sim.levelData.boss;
    if (!b || !def) return false;
    const pcx = sim.px + pW / 2;
    const pcy = sim.py + pH / 2;
    b.flash = Math.max(0, b.flash - dt);
    b.deflect = Math.max(0, b.deflect - dt);

    if (b.mode === 'dead') return false;

    if (b.mode === 'enter') {
      b.timer -= dt;
      const k = 1 - Math.max(0, b.timer) / 2.6;
      b.y = -50 + (def.y + 50) * (1 - Math.pow(1 - k, 3));
      if (b.timer <= 0) {
        b.mode = 'attack';
        b.timer = 1.2;
        b.phase = 1;
        syncHudFromSim(sim);
      }
      return false;
    }

    if (b.mode === 'dying') {
      b.timer -= dt;
      if (Math.random() < 0.5) {
        spawnBurst(
          sim,
          b.x + (Math.random() - 0.5) * BOSS_DRAW_W,
          b.y + (Math.random() - 0.5) * BOSS_DRAW_H,
          6,
          [THEME.zephyrusHighlight, THEME.lyraPurple, THEME.starlightCyan, '#FFD86B'],
          30,
          110,
          0.5,
        );
      }
      sim.shakeTimer = Math.max(sim.shakeTimer, 0.1);
      sim.shakeIntensity = 2.5;
      b.y += 14 * dt;
      if (b.timer <= 0) {
        b.mode = 'dead';
        sim.flashColor = '#FFFFFF';
        sim.flashAlpha = 0.6;
        sim.shakeTimer = 0.4;
        sim.shakeIntensity = 5;
        spawnBurst(sim, b.x, b.y, 40, [THEME.zephyrusHighlight, THEME.lyraPurple, THEME.starlightCyan, '#FFD86B'], 40, 190, 0.9);
        spawnPopup(sim, b.x, b.y - 16, 'CROWN SHATTERED!', '#FFD86B', 1.1);
        gameAudio.playLevelUpStinger();
        syncHudFromSim(sim);
      }
      return false;
    }

    // Hover: a gentle bob, glide sideways toward targetX
    b.y = def.y + Math.sin(sim.time * 2.1) * 3;
    if (b.mode === 'attack') {
      b.targetX = 240 + Math.sin(sim.time * 0.9) * 28;
    }
    b.x = approach(b.x, b.targetX, 5, dt);

    // --- pillars: telegraph -> strike ---
    for (const q of b.pillars) q.age += dt;
    b.pillars = b.pillars.filter((q) => q.age < q.tele + q.strike);

    const surging = sim.isSurgeDash && sim.dashTimer > 0;
    b.grace = surging ? 0.5 : Math.max(0, b.grace - dt);
    let hurt = false;
    for (const q of b.pillars) {
      if (q.age < q.tele || q.hit) continue;
      if (!q.struckSound) {
        q.struckSound = true;
        playBossPillarStrikeCue();
        spawnBurst(sim, q.x, def.floorY - 4, 6, ['#FFD86B', '#FF4F93', THEME.starlightCyan], 25, 70, 0.25);
      }
      if (surging) continue;
      if (rectsOverlap(sim.px + 2, sim.py + 4, pW - 4, pH - 6, q.x - 12, 0, 24, def.floorY)) {
        q.hit = true;
        hurt = true;
      }
    }

    // --- modes ---
    if (b.mode === 'attack') {
      b.timer -= dt;
      if (b.pillars.length === 0 && b.timer <= 0) {
        if (b.volleysDone >= 2) {
          b.mode = 'open';
          b.timer = 6.5;
          b.openSide = pcx < 240 ? -1 : 1;
          b.ptimer = b.phase >= 2 ? 1.8 : 99;
          b.targetX = b.openSide < 0 ? def.openLeftX : def.openRightX;
          gameAudio.playConfirmSelect();
          spawnPopup(sim, b.x, b.y - 38, 'CORE EXPOSED!', THEME.starlightCyan, 0.9);
          syncHudFromSim(sim);
        } else {
          spawnBossVolley(sim, b, pcx, pcy);
          b.volleysDone += 1;
        }
      }
    } else if (b.mode === 'open') {
      b.timer -= dt;
      b.ptimer -= dt;
      if (b.ptimer <= 0) {
        const onTowerNow = pcy < 150 && (pcx < 72 || pcx > 408);
        if (onTowerNow) {
          b.pillars.push({x: pcx, age: 0, tele: b.phase === 2 ? 1.2 : 1.0, strike: 0.35, hit: false});
          playBossTelegraphCue();
        }
        b.ptimer = b.phase === 2 ? 3.4 : 2.6;
      }
      const side: -1 | 1 = pcx < 240 ? -1 : 1;
      if (side !== b.openSide && b.timer > 1.0) {
        b.openSide = side;
        b.targetX = side < 0 ? def.openLeftX : def.openRightX;
      }
      if (b.timer <= 0) {
        b.mode = 'attack';
        b.volleysDone = 0;
        b.timer = 1.0;
        b.targetX = 240;
        syncHudFromSim(sim);
      }
    } else if (b.mode === 'stagger') {
      b.timer -= dt;
      b.targetX = 240;
      if (b.timer <= 0) {
        b.mode = 'attack';
        b.volleysDone = 0;
        b.timer = 1.0;
        syncHudFromSim(sim);
      }
    }

    // --- getting hit: only by a crystal surge, only while open ---
    if (surging && sim.crystalSurge && (b.mode === 'open' || b.mode === 'attack')) {
      if (
        rectsOverlap(
          sim.px - 4, sim.py - 4, pW + 8, pH + 8,
          b.x - 36, b.y - 28, 72, 56,
        )
      ) {
        if (b.mode === 'open') {
          b.hp -= 1;
          b.flash = 0.5;
          b.pillars = [];
          sim.crystalSurge = false;
          sim.shakeTimer = 0.32;
          sim.shakeIntensity = 4.2;
          sim.flashColor = THEME.zephyrusHighlight;
          sim.flashAlpha = 0.4;
          spawnBurst(sim, b.x, b.y, 26, [THEME.zephyrusHighlight, THEME.lyraPurple, THEME.starlightCyan, '#FFD86B'], 40, 160, 0.6);
          spawnPopup(sim, b.x, b.y - 32, b.hp <= 0 ? 'FINAL STRIKE!' : `CORE HIT! (${b.hp}/${b.maxHp})`, '#FFD86B', 0.9);
          gameAudio.playGeneralDamage();
          if (b.hp <= 0) {
            b.mode = 'dying';
            b.timer = 2.4;
          } else {
            b.mode = 'stagger';
            b.timer = 1.6;
            const ph = bossPhaseOf(b.hp);
            if (ph !== b.phase) {
              b.phase = ph;
              sim.healCooldown = 0; // a breather: Lyra's Heal is ready again
              sim.bannerText = ph === 2 ? 'THE WARDEN QUICKENS' : 'THE WARDEN BLAZES';
              sim.bannerTimer = 2.2;
              playBossPhaseShiftCue();
              spawnPopup(sim, sim.px + pW / 2, sim.py - 12, 'HEAL RESTORED!', THEME.zephyrusEmerald, 0.95);
            }
          }
          syncHudFromSim(sim);
        } else if (b.deflect <= 0) {
          b.deflect = 0.5;
          gameAudio.playShieldBlock();
          spawnBurst(sim, b.x, b.y, 8, [THEME.lyraViolet, THEME.starlightCyan], 20, 70, 0.3);
          spawnPopup(sim, b.x, b.y - 34, 'WAIT FOR OPEN CORE!', THEME.lyraPurple, 0.85);
        }
      }
    }

    // --- touching the Warden hurts (a surge slips past) ---
    if (
      !surging &&
      b.grace <= 0 &&
      (b.mode === 'attack' || b.mode === 'open') &&
      rectsOverlap(sim.px + 2, sim.py + 4, pW - 4, pH - 6, b.x - 22, b.y - 18, 44, 36)
    ) {
      hurt = true;
    }

    if (hurt) {
      b.pillars = [];
      b.timer = Math.max(b.timer, 1.4);
      damagePlayer(sim, false);
      return true;
    }
    return false;
  };

  // --- MAIN FIXED-STEP UPDATE (60Hz) ---
  const update = (dt: number) => {
    const sim = simRef.current;

    // Handle R-key instant room reset during PLAYING or GAME_OVER (skips dialogue!)
    if (extraKeysRef.current.resetEdge) {
      extraKeysRef.current.resetEdge = false;
      if (
        (gameStateRef.current.status === 'PLAYING' &&
          activeDialogueRef.current === null &&
          !isGameMenuOpenRef.current &&
          !isHowToPlayOpenRef.current) ||
        gameStateRef.current.status === 'GAME_OVER'
      ) {
        startRun(gameStateRef.current.level, levelStartScoreRef.current, {
          playDialogue: false,
        });
        return;
      }
    }

    // Handle P-key pause toggle
    if (extraKeysRef.current.pauseEdge) {
      extraKeysRef.current.pauseEdge = false;
      if (
        gameStateRef.current.status === 'PLAYING' &&
        activeDialogueRef.current === null
      ) {
        if (isHowToPlayOpenRef.current) {
          setIsHowToPlayOpen(false);
        } else {
          setIsGameMenuOpen((prev) => !prev);
        }
        return;
      }
    }

    // Gentle living idle animation over the live scene while Dialogue Box is active
    if (
      activeDialogueRef.current !== null &&
      !isGameMenuOpenRef.current &&
      !isHowToPlayOpenRef.current
    ) {
      sim.time += dt;
      if (sim.animState.currentAction !== 'idle') {
        sim.animState = {currentAction: 'idle', currentFrame: 0, timer: 0};
      }
      if (spriteRendererRef.current) {
        sim.animState = spriteRendererRef.current.getNextState(sim.animState, dt);
      }
      const pWIdle = getConfig('playerHitboxWidth');
      const pHIdle = getConfig('playerHitboxHeight');
      const pcxIdle = sim.px + pWIdle / 2;
      const pcyIdle = sim.py + pHIdle / 2;
      const orbitX = sim.facingRight ? -18 : 18;
      sim.lyraTargetX = pcxIdle + orbitX + Math.cos(sim.time * 2.2) * 5;
      sim.lyraTargetY = pcyIdle - 14 + Math.sin(sim.time * 2.9) * 4;
      sim.lyraX = approach(sim.lyraX, sim.lyraTargetX, 8, dt);
      sim.lyraY = approach(sim.lyraY, sim.lyraTargetY, 8, dt);
      return;
    }

    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpenRef.current ||
      isHowToPlayOpenRef.current
    ) {
      return;
    }

    // Tiny hit-stop after the blade connects: the world holds still for a few frames
    if (sim.sliceFreeze > 0) {
      sim.sliceFreeze -= 1;
      for (const sl of sim.slashes) sl.t += dt * 0.15;
      return;
    }

    sim.time += dt;
    if (!sim.stageCompleted) {
      sim.stageTime += dt;
    }
    if (sim.bannerTimer > 0) {
      sim.bannerTimer = Math.max(0, sim.bannerTimer - dt);
    }

    const input = inputRef.current;
    const t = touchRef.current;
    const pW = getConfig('playerHitboxWidth');
    const pH = getConfig('playerHitboxHeight');
    const pcx = sim.px + pW / 2;
    const pcy = sim.py + pH / 2;

    // --- 1. TRUE 3-FRAME HIT-STOP FREEZE FOR AEOLIAN SURGE ---
    if (sim.hitStopFrames > 0) {
      // Continuously poll live directional input during freeze to steer exit angle!
      const liveAim = getLiveAimDirection(sim);
      const hasInput =
        input.actions.left ||
        input.actions.right ||
        input.actions.up ||
        input.actions.down ||
        (t.stickActive && Math.hypot(t.stickX, t.stickY) > getConfig('touchDeadZone'));
      if (hasInput) {
        sim.pendingSurgeDirX = liveAim.dx;
        sim.pendingSurgeDirY = liveAim.dy;
      }

      sim.hitStopFrames -= 1;
      if (sim.hitStopFrames <= 0) {
        // Release Aeolian Surge launch!
        let sx = sim.pendingSurgeDirX;
        let sy = sim.pendingSurgeDirY;
        // Gentle upward lift bias on near-flat exits so aerial chasm crossings soar cleanly
        if (Math.abs(sy) < 0.22) {
          sy = -0.28;
        }
        const slen = Math.hypot(sx, sy) || 1;
        sx /= slen;
        sy /= slen;

        const surgeSpd = getConfig('surgeSpeed');
        sim.vx = sx * surgeSpd;
        sim.vy = sy * surgeSpd;
        sim.dashDirX = sx;
        sim.dashDirY = sy;
        sim.dashTimer = getConfig('surgeDuration');
        sim.dashCooldown = 0.06;
        sim.dashAvailable = true; // Immediately restores air dash!
        sim.isSurgeDash = true;
        sim.crystalSurge = sim.pendingCrystalSurge;
        sim.isGrounded = false;
        if (Math.abs(sx) > 0.05) {
          sim.facingRight = sx > 0;
        }

        sim.surgeChain += 1;
        if (sim.surgeChain > sim.maxChain) {
          sim.maxChain = sim.surgeChain;
          if (sim.maxChain > bestChain) {
            setBestChain(sim.maxChain);
            writeStoredNumber(STORAGE_KEYS.maxChain, sim.maxChain);
          }
        }

        const gained = getConfig('surgeScore') * sim.surgeChain;
        setGameState((prev) => ({...prev, score: prev.score + gained}));

        // Musical Lydian scale ascent + Chromatic Slipstream Split + screen shake
        playLydianSurgeChord(sim.surgeChain);
        sim.chromaticTimer = 0.22;
        sim.flashColor = THEME.zephyrusHighlight;
        sim.flashAlpha = 0.24;
        sim.shakeTimer = 0.16;
        sim.shakeIntensity = 3;
        sim.animState = {currentAction: 'attack', currentFrame: 0, timer: 0};

        spawnBurst(
          sim,
          pcx,
          pcy,
          20,
          [
            THEME.zephyrusEmerald,
            THEME.zephyrusHighlight,
            THEME.lyraPurple,
            THEME.starlightCyan,
          ],
          55,
          155,
          0.42,
        );
        spawnTether(
          sim,
          sim.pendingSurgeOriginX,
          sim.pendingSurgeOriginY,
          pcx,
          pcy,
          sim.crystalSurge ? THEME.starlightCyan : THEME.zephyrusEmerald,
        );
        spawnPopup(
          sim,
          pcx,
          sim.py - 12,
          sim.surgeChain > 1 ? `SURGE x${sim.surgeChain}!` : 'SURGE!',
          sim.crystalSurge ? THEME.starlightCyan : THEME.zephyrusHighlight,
          0.65,
        );
        syncHudFromSim(sim);
      }
      return;
    }

    // --- 2. PROCESS LYRA ABILITIES (PULSE & ANCHOR) ---
    sim.pulseCooldown = Math.max(0, sim.pulseCooldown - dt);

    // Direct canvas clicks / taps
    while (pointerQueueRef.current.length > 0) {
      const evt = pointerQueueRef.current.shift()!;
      const wx = evt.vx + sim.camX;
      const wy = evt.vy + sim.camY;
      if (evt.kind === 'pulse') {
        castHarmonicPulse(sim, wx, wy);
      } else {
        toggleLyraAnchor(sim, wx, wy);
      }
    }

    // Touch Anchor button tap
    if ((t.taps.anchor ?? 0) > 0) {
      t.taps.anchor = 0;
      const ax = pcx + (sim.facingRight ? 36 : -36);
      const ay = pcy - 18;
      toggleLyraAnchor(sim, ax, ay);
    }

    // Touch Pulse button: pulse just in front of Zephyrus
    if ((t.taps.pulse ?? 0) > 0) {
      t.taps.pulse = 0;
      castHarmonicPulse(sim, pcx + (sim.facingRight ? 42 : -42), pcy - 10);
    }

    // Lyra abilities: Starlight Ward (C) & Lumen Sight (V), or touch buttons
    if (extraKeysRef.current.wardEdge || (t.taps.ward ?? 0) > 0) {
      extraKeysRef.current.wardEdge = false;
      t.taps.ward = 0;
      castWard(sim);
    }
    if (extraKeysRef.current.lightEdge || (t.taps.light ?? 0) > 0) {
      extraKeysRef.current.lightEdge = false;
      t.taps.light = 0;
      castLight(sim);
    }
    if (extraKeysRef.current.sliceEdge || (t.taps.slice ?? 0) > 0) {
      extraKeysRef.current.sliceEdge = false;
      t.taps.slice = 0;
      castSlice(sim);
    }
    if (extraKeysRef.current.healEdge || (t.taps.heal ?? 0) > 0) {
      extraKeysRef.current.healEdge = false;
      t.taps.heal = 0;
      castHeal(sim);
    }

    // Keyboard Pulse & Anchor shortcuts
    if (extraKeysRef.current.pulseEdge) {
      extraKeysRef.current.pulseEdge = false;
      const wx = sim.cursorActive
        ? sim.cursorX + sim.camX
        : pcx + (sim.facingRight ? 42 : -42);
      const wy = sim.cursorActive ? sim.cursorY + sim.camY : pcy - 10;
      castHarmonicPulse(sim, wx, wy);
    }
    if (extraKeysRef.current.anchorEdge) {
      extraKeysRef.current.anchorEdge = false;
      const wx = sim.cursorActive
        ? sim.cursorX + sim.camX
        : pcx + (sim.facingRight ? 42 : -42);
      const wy = sim.cursorActive ? sim.cursorY + sim.camY : pcy - 14;
      toggleLyraAnchor(sim, wx, wy);
    }

    // Update Lyra anchor timer & position
    if (sim.lyraAnchored) {
      sim.lyraAnchorTimer -= dt;
      if (sim.lyraAnchorTimer <= 0) {
        sim.lyraAnchored = false;
        sim.lyraAnchorTimer = 0;
      } else {
        sim.lyraTargetX = sim.lyraAnchorX;
        sim.lyraTargetY = sim.lyraAnchorY;
      }
    } else if (sim.pulses.length === 0) {
      const orbitOffsetX = sim.facingRight ? -18 : 18;
      sim.lyraTargetX = pcx + orbitOffsetX + Math.cos(sim.time * 2.4) * 5;
      sim.lyraTargetY = pcy - 14 + Math.sin(sim.time * 3.1) * 4;
    }
    sim.lyraX = approach(sim.lyraX, sim.lyraTargetX, 11, dt);
    sim.lyraY = approach(sim.lyraY, sim.lyraTargetY, 11, dt);

    // Update expanding Harmonic Pulses (sweep ghost platforms & crystals as wavefront grows)
    const ghostDur = getConfig('ghostSolidDuration') * (assistOnRef.current ? 1.22 : 1.0);
    const crystalDur = getConfig('crystalTuneDuration') * (assistOnRef.current ? 1.24 : 1.0);
    for (let i = sim.pulses.length - 1; i >= 0; i--) {
      const pulse = sim.pulses[i];
      pulse.age += dt;
      const progress = clamp(pulse.age / pulse.duration, 0, 1);
      // Fast ease-out expansion
      pulse.radius = 6 + (pulse.maxRadius - 6) * (1 - Math.pow(1 - progress, 2.2));

      for (const p of sim.levelData.platforms) {
        if (!p.harmonic) continue;
        const cx = clamp(pulse.x, p.x, p.x + p.w);
        const cy = clamp(pulse.y, p.y, p.y + p.h);
        if (Math.hypot(pulse.x - cx, pulse.y - cy) <= pulse.radius) {
          const wasOffline = (sim.ghostTimers[p.id] ?? 0) <= 0.1;
          sim.ghostTimers[p.id] = Math.max(sim.ghostTimers[p.id] ?? 0, ghostDur);
          if (wasOffline) {
            spawnTether(sim, pulse.x, pulse.y, p.x + p.w / 2, p.y + p.h / 2, THEME.lyraPurple);
          }
        }
      }
      for (const c of sim.crystals) {
        if (Math.hypot(pulse.x - c.x, pulse.y - c.y) <= pulse.radius + 10) {
          if (c.tunedTimer <= 0) {
            gameAudio.playPowerupChime();
            const pts = getConfig('crystalTuneScore');
            setGameState((prev) => ({
              ...prev,
              score: prev.score + pts,
            }));
            spawnBurst(
              sim,
              c.x,
              c.y,
              10,
              [THEME.starlightCyan, THEME.lyraPurple],
              25,
              75,
              0.32,
            );
            spawnPopup(sim, c.x, c.y - 14, `+${pts} TUNED`, THEME.starlightCyan);
            spawnTether(sim, pulse.x, pulse.y, c.x, c.y, THEME.starlightCyan);
          }
          c.tunedTimer = crystalDur;
          c.maxTune = crystalDur;
        }
      }
      if (pulse.age >= pulse.duration) {
        sim.pulses.splice(i, 1);
      }
    }

    // Decay ghost platform timers & crystal tune timers
    for (const id of Object.keys(sim.ghostTimers)) {
      sim.ghostTimers[id] = Math.max(0, sim.ghostTimers[id] - dt);
    }
    for (const c of sim.crystals) {
      if (c.tunedTimer > 0) c.tunedTimer = Math.max(0, c.tunedTimer - dt);
      if (c.retriggerCooldown > 0) {
        c.retriggerCooldown = Math.max(0, c.retriggerCooldown - dt);
      }
    }

    // Update harmonic tethers, floating popups, ambient motes, and Wind-Wave projectiles
    for (let i = sim.tethers.length - 1; i >= 0; i--) {
      sim.tethers[i].life -= dt;
      if (sim.tethers[i].life <= 0) sim.tethers.splice(i, 1);
    }
    for (let i = sim.popups.length - 1; i >= 0; i--) {
      const pop = sim.popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= 0.93;
      pop.life -= dt;
      if (pop.life <= 0) sim.popups.splice(i, 1);
    }
    for (const mote of sim.ambientMotes) {
      mote.x += mote.vx * dt;
      mote.y += (mote.vy + Math.sin(sim.time * 1.4 + mote.phase) * 3.5) * dt;
      if (mote.x < 0) mote.x += sim.levelData.width;
      else if (mote.x > sim.levelData.width) mote.x -= sim.levelData.width;
      if (mote.y < 12) mote.y = sim.levelData.height - 20;
      else if (mote.y > sim.levelData.height - 16) mote.y = 14;
    }
    for (let i = sim.windWaves.length - 1; i >= 0; i--) {
      const w = sim.windWaves[i];
      w.x += w.vx * dt;
      w.life -= dt;
      if (Math.random() < 0.55 && sim.particles.length < 220) {
        sim.particles.push({
          x: w.x - w.dir * 4,
          y: w.y + (Math.random() - 0.5) * 18,
          vx: -w.dir * (18 + Math.random() * 24),
          vy: (Math.random() - 0.5) * 14,
          life: 0.18,
          maxLife: 0.18,
          size: Math.random() > 0.5 ? 2 : 1,
          color: Math.random() > 0.4 ? THEME.zephyrusHighlight : THEME.starlightCyan,
        });
      }
      const waveHit = applyBladeRectHit(sim, w.x - 12, w.y - 18, 24, 36, w.x, w.y, w.dir, true);
      if (waveHit) {
        sim.shakeTimer = Math.max(sim.shakeTimer, 0.1);
        sim.shakeIntensity = Math.max(sim.shakeIntensity, 1.8);
      }
      if (w.life <= 0 || w.x < -20 || w.x > sim.levelData.width + 20) {
        sim.windWaves.splice(i, 1);
      }
    }

    // --- 3. ZEPHYRUS INPUTS (KEYBOARD + TOUCH ANALOG UNIFIED) ---
    const gp = padRef.current;
    const kbMoveX =
      (input.actions.right || t.held.right || gp.right ? 1 : 0) -
      (input.actions.left || t.held.left || gp.left ? 1 : 0);
    const shapedStickX = t.stickActive
      ? shapeAxis(t.stickX, getConfig('touchDeadZone'), getConfig('touchSteerExpo'))
      : 0;
    const rawMoveX = t.stickActive && Math.abs(shapedStickX) > 0 ? shapedStickX : kbMoveX;
    sim.moveSmoothX = approach(
      sim.moveSmoothX,
      rawMoveX,
      rawMoveX === 0 ? getConfig('steerReturnRate') : getConfig('steerRate'),
      dt,
    );

    const jumpHeld = Boolean(
      input.actions.confirm || input.actions.up || t.held.jump || gp.jump,
    );
    const jumpPressedEdge =
      (jumpHeld && !lastJumpHeldRef.current) || (t.taps.jump ?? 0) > 0;
    t.taps.jump = 0;

    const dashPressedEdge = extraKeysRef.current.dashEdge || (t.taps.dash ?? 0) > 0;
    extraKeysRef.current.dashEdge = false;
    t.taps.dash = 0;

    // Input buffers (ergonomic touch helper widens coyote & buffer slightly while keeping kb crisp)
    const coyoteLimit = getConfig('coyoteTime') + (t.usingTouch ? 0.04 : 0);
    const jumpBufLimit = getConfig('jumpBufferTime') + (t.usingTouch ? 0.04 : 0);
    const dashBufLimit = getConfig('dashBufferTime') + (t.usingTouch ? 0.04 : 0);

    if (jumpPressedEdge) {
      sim.jumpBufferTimer = jumpBufLimit;
    } else {
      sim.jumpBufferTimer = Math.max(0, sim.jumpBufferTimer - dt);
    }

    if (dashPressedEdge) {
      sim.dashBufferTimer = dashBufLimit;
    } else {
      sim.dashBufferTimer = Math.max(0, sim.dashBufferTimer - dt);
    }

    if (sim.isGrounded) {
      sim.coyoteTimer = coyoteLimit;
      sim.dashAvailable = true;
      if (sim.dashTimer <= 0) {
        sim.surgeChain = 0;
      }
    } else {
      sim.coyoteTimer = Math.max(0, sim.coyoteTimer - dt);
    }

    sim.dashCooldown = Math.max(0, sim.dashCooldown - dt);
    sim.hurtTimer = Math.max(0, sim.hurtTimer - dt);
    sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
    sim.shieldTimer = Math.max(0, sim.shieldTimer - dt);
    sim.shieldCooldown = Math.max(0, sim.shieldCooldown - dt);
    sim.lightTimer = Math.max(0, sim.lightTimer - dt);
    sim.lightCooldown = Math.max(0, sim.lightCooldown - dt);
    sim.healCooldown = Math.max(0, sim.healCooldown - dt);
    sim.sliceCooldown = Math.max(0, sim.sliceCooldown - dt);
    sim.comboWindow = Math.max(0, sim.comboWindow - dt);
    sim.bossWarningCooldown = Math.max(0, sim.bossWarningCooldown - dt);
    if (sim.shardStreakTimer > 0) {
      sim.shardStreakTimer = Math.max(0, sim.shardStreakTimer - dt);
      if (sim.shardStreakTimer <= 0) sim.shardStreak = 0;
    }
    for (const sl of sim.slashes) sl.t += dt;
    sim.slashes = sim.slashes.filter((sl) => sl.t < SLICE_TRAIL + SLICE_SWEEP);

    // --- 3b. MOVING PLATFORMS: glide, and carry whoever is standing on them ---
    for (const m of sim.movers) {
      const oldX = m.plat.x;
      const oldY = m.plat.y;
      const {ox, oy} = moverOffset(m.plat.move!, sim.time);
      m.plat.x = m.bx + ox;
      m.plat.y = m.by + oy;
      const ddx = m.plat.x - oldX;
      const ddy = m.plat.y - oldY;
      // Standing on it? (grounded, feet on the old top edge, overlapping sideways)
      if (
        sim.isGrounded &&
        sim.dashTimer <= 0 &&
        Math.abs(sim.py + pH - oldY) < 2.5 &&
        sim.px + pW > oldX + 1 &&
        sim.px < oldX + m.plat.w - 1
      ) {
        sim.px += ddx;
        sim.py += ddy;
      }
    }

    // --- 4. TRIGGER GALE DASH ---
    if (sim.dashBufferTimer > 0 && sim.dashAvailable && sim.dashCooldown <= 0 && sim.dashTimer <= 0) {
      const aim = getLiveAimDirection(sim);
      const dashSpd = getConfig('dashSpeed');
      sim.dashDirX = aim.dx;
      sim.dashDirY = aim.dy;
      sim.vx = aim.dx * dashSpd;
      sim.vy = aim.dy * dashSpd;
      sim.dashTimer = getConfig('dashDuration');
      sim.dashCooldown = getConfig('dashCooldown');
      sim.dashAvailable = false;
      sim.isSurgeDash = false;
      sim.crystalSurge = false;
      sim.dashBufferTimer = 0;
      sim.coyoteTimer = 0;
      sim.isGrounded = false;
      if (Math.abs(aim.dx) > 0.05) {
        sim.facingRight = aim.dx > 0;
      }
      sim.animState = {currentAction: 'attack', currentFrame: 0, timer: 0};
      gameAudio.playArcadeLaser();
      spawnBurst(
        sim,
        pcx,
        pcy,
        10,
        [THEME.zephyrusEmerald, THEME.zephyrusHighlight],
        35,
        95,
        0.26,
      );
    }

    // --- 5. MOVEMENT & ASYMMETRIC GRAVITY PHYSICS ---
    if (sim.dashTimer > 0) {
      sim.dashTimer -= dt;
      // Preserve crisp dash speed while dashing; bleed slightly into momentum when finishing
      if (sim.dashTimer <= 0) {
        sim.vx *= 0.65;
        sim.vy *= 0.62;
        sim.isSurgeDash = false;
        sim.crystalSurge = false;
      }
    } else {
      const maxRun = getConfig('maxRunSpeed');
      const accel = sim.isGrounded ? getConfig('groundAccel') : getConfig('airAccel');
      const decel = sim.isGrounded ? getConfig('groundDecel') : getConfig('airDecel');
      const skid = getConfig('skidDecel');

      if (Math.abs(sim.moveSmoothX) > 0.04) {
        const targetVx = sim.moveSmoothX * maxRun;
        const reversing =
          sim.isGrounded && Math.sign(targetVx) !== 0 && Math.sign(sim.vx) === -Math.sign(targetVx) && Math.abs(sim.vx) > 25;
        const rate = reversing ? skid : accel;
        if (sim.vx < targetVx) {
          sim.vx = Math.min(targetVx, sim.vx + rate * dt);
        } else if (sim.vx > targetVx) {
          sim.vx = Math.max(targetVx, sim.vx - rate * dt);
        }
        if (reversing && Math.random() < 0.45 && sim.particles.length < 220) {
          sim.particles.push({
            x: sim.px + pW / 2,
            y: sim.py + pH - 1,
            vx: Math.sign(sim.vx) * (15 + Math.random() * 20),
            vy: -12 - Math.random() * 18,
            life: 0.22,
            maxLife: 0.22,
            size: 1,
            color: THEME.tileHighlight,
          });
        }
      } else {
        if (Math.abs(sim.vx) <= decel * dt) {
          sim.vx = 0;
        } else {
          sim.vx -= Math.sign(sim.vx) * decel * dt;
        }
      }

      if (sim.isGrounded && Math.abs(sim.vx) > 95) {
        sim.dustAccum += dt;
        if (sim.dustAccum >= 0.11 && sim.particles.length < 220) {
          sim.dustAccum = 0;
          sim.particles.push({
            x: sim.px + pW / 2 - Math.sign(sim.vx) * 4,
            y: sim.py + pH - 1,
            vx: -Math.sign(sim.vx) * (10 + Math.random() * 14),
            vy: -8 - Math.random() * 12,
            life: 0.2,
            maxLife: 0.2,
            size: 1,
            color: THEME.zephyrusHighlight,
          });
        }
      } else {
        sim.dustAccum = 0;
      }

      // Execute buffered or coyote Jump
      if (sim.jumpBufferTimer > 0 && sim.coyoteTimer > 0) {
        sim.vy = -getConfig('jumpSpeed');
        sim.isGrounded = false;
        sim.coyoteTimer = 0;
        sim.jumpBufferTimer = 0;
        sim.animState = {currentAction: 'jump', currentFrame: 0, timer: 0};
        gameAudio.playRetroJump();
        spawnBurst(
          sim,
          sim.px + pW / 2,
          sim.py + pH,
          6,
          [THEME.zephyrusHighlight, THEME.zephyrusEmerald],
          18,
          55,
          0.22,
        );
      }

      // Asymmetric gravity + Apex Hang + Variable Jump-Cut + Updraft Glide
      let gravity = getConfig('gravityFalling');
      if (sim.vy < 0) {
        if (!jumpHeld) {
          // Early release jump-cut for snappy short hops
          gravity = getConfig('gravityRising') * getConfig('jumpCutMultiplier');
        } else if (Math.abs(sim.vy) < getConfig('apexThreshold')) {
          gravity = getConfig('gravityApex');
        } else {
          gravity = getConfig('gravityRising');
        }
      } else if (jumpHeld && Math.abs(sim.vy) < getConfig('apexThreshold')) {
        gravity = getConfig('gravityApex');
      }

      sim.vy += gravity * dt;

      // Updraft Glide when holding jump while falling
      const isGliding = !sim.isGrounded && jumpHeld && sim.vy > 0;
      const fallCap = isGliding
        ? getConfig('glideMaxFallSpeed')
        : getConfig('maxFallSpeed');
      if (sim.vy > fallCap) {
        sim.vy = approach(sim.vy, fallCap, isGliding ? 16 : 25, dt);
      }

      // Subtle emerald glide particles
      if (isGliding && Math.random() < 0.35 && sim.particles.length < 220) {
        sim.particles.push({
          x: sim.px + Math.random() * pW,
          y: sim.py + pH - 4,
          vx: (Math.random() - 0.5) * 16,
          vy: -20 - Math.random() * 20,
          life: 0.25,
          maxLife: 0.25,
          size: 1,
          color: THEME.zephyrusHighlight,
        });
      }
    }

    // --- 6. WIND TUNNELS (Velocity boost & instant air dash refresh) ---
    for (const wt of sim.levelData.windTunnels) {
      if (!gustPhase(wt, sim.time).active) continue; // pulsing gust is resting
      if (rectsOverlap(sim.px, sim.py, pW, pH, wt.x, wt.y, wt.w, wt.h)) {
        sim.dashAvailable = true;
        const glideBoost = jumpHeld ? 1.25 : 1.0;
        if (wt.vy !== 0) {
          const targetVy = wt.vy * 0.56 * glideBoost;
          sim.vy = approach(sim.vy, targetVy, 8.5, dt);
        }
        if (wt.vx !== 0) {
          const targetVx = wt.vx * 0.92;
          sim.vx = approach(sim.vx, targetVx, 7.5, dt);
        }
      }
    }

    // Update facing direction strictly from horizontal velocity
    if (sim.vx > 0.01) sim.facingRight = true;
    else if (sim.vx < -0.01) sim.facingRight = false;

    // --- 7. GOLDEN RULE SEPARATE X THEN Y AABB COLLISION RESOLUTION ---
    const solidPlatforms = sim.levelData.platforms.filter((p) => {
      if (p.crumble && (sim.crumbles[p.id]?.gone ?? 0) > 0) return false;
      if (p.breakable && sim.broken[p.id]) return false;
      if (p.harmonic || p.hidden) return (sim.ghostTimers[p.id] ?? 0) > 0;
      return true;
    });

    // X Axis
    sim.px += sim.vx * dt;
    sim.px = clamp(sim.px, 0, sim.levelData.width - pW);
    for (const plat of solidPlatforms) {
      if (rectsOverlap(sim.px, sim.py, pW, pH, plat.x, plat.y, plat.w, plat.h)) {
        if (sim.vx > 0) {
          sim.px = plat.x - pW;
          sim.vx = 0;
        } else if (sim.vx < 0) {
          sim.px = plat.x + plat.w;
          sim.vx = 0;
        } else {
          // Center-safe push-out
          const dx = sim.px + pW / 2 - (plat.x + plat.w / 2);
          sim.px = dx >= 0 ? plat.x + plat.w : plat.x - pW;
        }
      }
    }

    // Y Axis
    sim.wasGrounded = sim.isGrounded;
    sim.isGrounded = false;
    sim.py += sim.vy * dt;
    const cornerNudge = getConfig('cornerCorrectionPx');

    for (const plat of solidPlatforms) {
      if (rectsOverlap(sim.px, sim.py, pW, pH, plat.x, plat.y, plat.w, plat.h)) {
        if (sim.vy >= 0) {
          sim.py = plat.y - pH;
          sim.vy = 0;
          sim.isGrounded = true;
        } else {
          // Corner Correction (Ledge Nudging when rising)
          const overlapLeft = sim.px + pW - plat.x;
          const overlapRight = plat.x + plat.w - sim.px;
          if (overlapLeft > 0 && overlapLeft <= cornerNudge) {
            sim.px -= overlapLeft;
          } else if (overlapRight > 0 && overlapRight <= cornerNudge) {
            sim.px += overlapRight;
          } else {
            sim.py = plat.y + plat.h;
            sim.vy = 0;
          }
        }
      }
    }

    // Crumbling platforms: shake after you stand on them, vanish, then return
    for (const plat of sim.levelData.platforms) {
      if (!plat.crumble) continue;
      const st = (sim.crumbles[plat.id] ??= {shake: -1, gone: 0});
      if (st.gone > 0) {
        st.gone -= dt;
        if (st.gone <= 0) {
          st.gone = 0;
          st.shake = -1;
          spawnBurst(
            sim,
            plat.x + plat.w / 2,
            plat.y + plat.h / 2,
            6,
            [THEME.zephyrusHighlight, THEME.tileHighlight],
            12,
            40,
            0.28,
          );
        }
        continue;
      }
      const standing =
        sim.isGrounded &&
        Math.abs(sim.py + pH - plat.y) < 1.5 &&
        sim.px + pW > plat.x &&
        sim.px < plat.x + plat.w;
      if (st.shake < 0 && standing) st.shake = CRUMBLE_DELAY;
      if (st.shake >= 0) {
        st.shake -= dt;
        if (st.shake < 0) {
          st.gone = CRUMBLE_GONE;
          spawnBurst(
            sim,
            plat.x + plat.w / 2,
            plat.y + plat.h / 2,
            10,
            [THEME.tileHighlight, THEME.zephyrusHighlight],
            20,
            80,
            0.4,
          );
        }
      }
    }

    // Landing juice
    if (sim.isGrounded && !sim.wasGrounded) {
      gameAudio.playJumpLandingThud();
      spawnBurst(
        sim,
        sim.px + pW / 2,
        sim.py + pH,
        5,
        [THEME.zephyrusHighlight, THEME.tileHighlight],
        14,
        42,
        0.2,
      );
    }

    // --- 8. CHECK AEOLIAN SURGE TRIGGERS (DASHING THROUGH PULSE OR TUNED CRYSTAL) ---
    const newPcx = sim.px + pW / 2;
    const newPcy = sim.py + pH / 2;
    if (sim.dashTimer > 0 && sim.hitStopFrames === 0) {
      const assistBonus = assistOnRef.current ? 8 : 0;
      let triggeredSurge = false;
      let originX = newPcx;
      let originY = newPcy;

      // Check tuned Frequency Crystals first
      let fromCrystal = false;
      for (const c of sim.crystals) {
        if (c.tunedTimer <= 0 || c.retriggerCooldown > 0) continue;
        if (Math.hypot(newPcx - c.x, newPcy - c.y) <= 22 + assistBonus) {
          c.tunedTimer = 0; // Consumes tuned charge
          c.retriggerCooldown = 0.25;
          triggeredSurge = true;
          fromCrystal = true;
          originX = c.x;
          originY = c.y;
          break;
        }
      }

      // Check active Harmonic Pulses
      if (!triggeredSurge) {
        for (const pulse of sim.pulses) {
          if (pulse.surged) continue;
          const dist = Math.hypot(newPcx - pulse.x, newPcy - pulse.y);
          if (dist <= pulse.radius + 10 + assistBonus) {
            pulse.surged = true;
            triggeredSurge = true;
            originX = pulse.x;
            originY = pulse.y;
            break;
          }
        }
      }

      if (triggeredSurge) {
        sim.pendingCrystalSurge = fromCrystal; // only crystal surges hurt the Warden
        sim.hitStopFrames = getConfig('surgeHitStopFrames');
        const aim = getLiveAimDirection(sim);
        sim.pendingSurgeDirX = aim.dx;
        sim.pendingSurgeDirY = aim.dy;
        sim.pendingSurgeOriginX = originX;
        sim.pendingSurgeOriginY = originY;
        // Brief anticipation chime right on hit-stop freeze
        gameAudio.playConfirmSelect();
      }
    }

    // --- 8b. THE CROWN WARDEN (only on the boss stage) ---
    if (sim.boss && updateBoss(sim, dt, pW, pH)) return;

    // --- 9. CHECKPOINTS, STARLIGHT SHARDS, SENTINELS, HAZARDS & GOAL SHRINE ---
    for (const cp of sim.levelData.checkpoints) {
      if (!sim.activatedCheckpoints[cp.id]) {
        if (rectsOverlap(sim.px, sim.py, pW, pH, cp.x - 10, cp.y - 34, 20, 34)) {
          sim.activatedCheckpoints[cp.id] = true;
          sim.respawnX = cp.x - pW / 2;
          sim.respawnY = cp.y - pH - 2;
          gameAudio.playPowerupChime();
          spawnBurst(
            sim,
            cp.x,
            cp.y - 24,
            14,
            [THEME.zephyrusEmerald, THEME.lyraPurple, THEME.starlightCyan],
            30,
            90,
            0.4,
          );
          spawnPopup(sim, cp.x, cp.y - 34, 'CHECKPOINT!', THEME.zephyrusHighlight, 0.9);
          syncHudFromSim(sim);
        }
      }
    }

    const pickupRadius = assistOnRef.current ? 21 : 16;
    for (const sh of sim.levelData.shards) {
      if (sim.collectedShards[sh.id]) continue;
      if (Math.hypot(newPcx - sh.x, newPcy - sh.y) <= pickupRadius + 8) {
        sim.collectedShards[sh.id] = true;
        sim.shardStreak += 1;
        sim.shardStreakTimer = 2.4;
        const basePts = getConfig('shardScore');
        const streakBonus = sim.shardStreak > 1 ? Math.min(100, (sim.shardStreak - 1) * 20) : 0;
        const totalPts = basePts + streakBonus;
        playShardStreak(sim.shardStreak);
        setGameState((prev) => ({
          ...prev,
          score: prev.score + totalPts,
        }));
        spawnBurst(
          sim,
          sh.x,
          sh.y,
          10,
          [THEME.starlightCyan, THEME.zephyrusHighlight, THEME.lyraPurple],
          25,
          75,
          0.32,
        );
        spawnPopup(
          sim,
          sh.x,
          sh.y - 10,
          sim.shardStreak > 1 ? `+${totalPts} x${sim.shardStreak}` : `+${totalPts}`,
          sim.shardStreak > 1 ? THEME.zephyrusHighlight : THEME.starlightCyan,
          0.65,
        );
        syncHudFromSim(sim);
      }
    }

    // Patrolling Void Sentinels
    const sentinelSpeedScale = assistOnRef.current ? 0.85 : 1.0;
    const senW = getConfig('assetSentinelWidth');
    const senH = getConfig('assetSentinelHeight');
    for (const sen of sim.sentinels) {
      sen.x += sen.dir * sen.speed * sentinelSpeedScale * dt;
      if (sen.x >= sen.maxX) {
        sen.x = sen.maxX;
        sen.dir = -1;
        spawnBurst(sim, sen.x + 6, sen.y, 3, [THEME.lyraPurple, THEME.hazardBright], 12, 34, 0.22);
      } else if (sen.x <= sen.minX) {
        sen.x = sen.minX;
        sen.dir = 1;
        spawnBurst(sim, sen.x - 6, sen.y, 3, [THEME.lyraPurple, THEME.hazardBright], 12, 34, 0.22);
      }
      sen.y = sen.baseY + Math.sin(sim.time * 3.4 + sen.phase) * sen.bobAmp;

      // Tight inner hitbox for fair dodging
      if (
        rectsOverlap(
          sim.px + 2,
          sim.py + 4,
          pW - 4,
          pH - 6,
          sen.x - senW * 0.34,
          sen.y - senH * 0.34,
          senW * 0.68,
          senH * 0.68,
        )
      ) {
        damagePlayer(sim, false);
        return;
      }
    }

    // Static Void Spikes (slightly inset hitbox for fair precision platforming)
    for (const hz of sim.levelData.hazards) {
      if (
        rectsOverlap(
          sim.px + 2,
          sim.py + 6,
          pW - 4,
          pH - 6,
          hz.x + 2,
          hz.y + 4,
          hz.w - 4,
          hz.h - 4,
        )
      ) {
        damagePlayer(sim, false);
        return;
      }
    }

    // Abyssal chasm check
    if (sim.py > sim.levelData.height + 24) {
      damagePlayer(sim, true);
      return;
    }

    // Goal Shrine Portal check
    const portalW = getConfig('assetPortalWidth');
    const portalH = getConfig('assetPortalHeight');
    const gx = sim.levelData.goal.x - portalW / 2;
    const gy = sim.levelData.goal.y - portalH;
    const goalOpen = !sim.boss || sim.boss.mode === 'dead'; // the portal only opens once the Warden is beaten
    if (
      goalOpen &&
      !sim.stageCompleted &&
      rectsOverlap(sim.px, sim.py, pW, pH, gx + 4, gy + 8, portalW - 8, portalH - 8)
    ) {
      sim.stageCompleted = true;
      sim.chromaticTimer = 0.32;
      sim.flashColor = THEME.starlightCyan;
      sim.flashAlpha = 0.35;
      spawnBurst(
        sim,
        sim.levelData.goal.x,
        sim.levelData.goal.y - portalH / 2,
        28,
        [THEME.zephyrusEmerald, THEME.starlightCyan, THEME.lyraPurple, THEME.zephyrusHighlight],
        45,
        150,
        0.55,
      );

      const bonus = getConfig('stageClearBonus') + sim.lives * 100;
      // Stage 11 (the Crown Warden) ends Chapter 1; stage 12 (the Blade Trial) is the last stage for now.
      const isFinalLevel = gameStateRef.current.level >= TOTAL_LEVELS;
      const isChapterEnd = gameStateRef.current.level === 11;
      const shardsCollected = Object.keys(sim.collectedShards).length;
      const totalShards = sim.levelData.shards.length;
      const nextScore = gameStateRef.current.score + bonus;
      const stageScore = Math.max(0, nextScore - levelStartScoreRef.current);
      const {rank, scorePct} = computeResonanceRank({
        stageIndex: sim.levelData.index,
        shardsCollected,
        totalShards,
        maxChain: sim.maxChain,
        livesRemaining: sim.lives,
        maxLives: getConfig('startingLives'),
        clearTimeSec: sim.stageTime,
      });

      const updatedRecords = saveStageRecord(sim.levelData.index, {
        bestRank: rank,
        bestScore: stageScore,
        bestTime: sim.stageTime,
        maxChain: sim.maxChain,
        bestShards: shardsCollected,
        totalShards,
      });
      setStageRecords(updatedRecords);

      // AUTOSAVE on stage clear: stage reached + Lyra abilities
      {
        const cur = saveRef.current ?? newSave();
        const nextStage = Math.min(sim.levelData.index + 1, TOTAL_LEVELS);
        const maxStage = Math.max(cur.maxStage, nextStage);
        const next: SaveData = {
          ...cur,
          maxStage,
          currentStage: nextStage,
          abilities: abilitiesForStage(maxStage),
          playSeconds: (cur.playSeconds ?? 0) + sim.stageTime,
        };
        abilitiesRef.current = next.abilities;
        persistSave(next);
      }
      setLastClearSummary({
        rank,
        scorePct,
        parTime: getStageParSeconds(sim.levelData.index),
        stageScore,
        clearTime: sim.stageTime,
        maxChain: sim.maxChain,
        shardsCollected,
        totalShards,
        livesRemaining: sim.lives,
      });

      clearStageBanner();
      if (isChapterEnd) {
        setActiveDialogue({
          context: 'victory_outro',
          lines: DIALOGUE_SCRIPTS.victory_outro,
        });
      }

      setGameState((prev) => ({
        ...prev,
        score: prev.score + bonus,
        status: isFinalLevel || isChapterEnd ? 'VICTORY' : 'LEVEL_COMPLETE',
      }));
      syncHudFromSim(sim);
      return;
    }

    // --- 10. ANIMATION STATE & WIND RIBBON / AFTERIMAGE JUICE ---
    const latestSlash = sim.slashes[sim.slashes.length - 1];
    const isSlashing = Boolean(latestSlash && latestSlash.t < 0.22);
    const isGlidingNow = !sim.isGrounded && jumpHeld && sim.vy > 0;
    let desiredAction = 'idle';
    if (sim.hurtTimer > 0) desiredAction = 'hurt';
    else if (isSlashing) desiredAction = 'slash';
    else if (sim.dashTimer > 0) desiredAction = 'dash';
    else if (isGlidingNow) desiredAction = 'glide';
    else if (!sim.isGrounded) desiredAction = sim.vy < 18 ? 'jump' : 'fall';
    else if (Math.abs(sim.vx) > 12) desiredAction = 'run';

    if (sim.animState.currentAction !== desiredAction) {
      sim.animState = {currentAction: desiredAction, currentFrame: 0, timer: 0};
    }
    if (spriteRendererRef.current) {
      sim.animState = spriteRendererRef.current.getNextState(sim.animState, dt);
    }

    const speed = Math.hypot(sim.vx, sim.vy);
    if (sim.dashTimer > 0 || speed > 170) {
      sim.ribbons.push({
        x: newPcx,
        y: newPcy,
        life: 0.24,
        maxLife: 0.24,
        surge: sim.isSurgeDash || sim.surgeChain > 0,
      });
      if (sim.ribbons.length > 36) sim.ribbons.shift();

      sim.afterimageAccum += dt;
      if (sim.dashTimer > 0 && sim.afterimageAccum >= 0.032) {
        sim.afterimageAccum = 0;
        sim.afterimages.push({
          x: sim.px,
          y: sim.py,
          facingRight: sim.facingRight,
          animState: {...sim.animState},
          life: 0.2,
          maxLife: 0.2,
          surge: sim.isSurgeDash,
        });
      }
    }

    for (let i = sim.ribbons.length - 1; i >= 0; i--) {
      sim.ribbons[i].life -= dt;
      if (sim.ribbons[i].life <= 0) sim.ribbons.splice(i, 1);
    }
    for (let i = sim.afterimages.length - 1; i >= 0; i--) {
      sim.afterimages[i].life -= dt;
      if (sim.afterimages[i].life <= 0) sim.afterimages.splice(i, 1);
    }
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) sim.particles.splice(i, 1);
    }

    // --- 11. SMOOTH DAMPED FOLLOW CAMERA WITH LOOK-AHEAD & VERTICAL DEADZONE ---
    const lookAhead = sim.facingRight ? 42 : -42;
    const targetCamX = clamp(
      newPcx + lookAhead - canvasWidth / 2,
      0,
      Math.max(0, sim.levelData.width - canvasWidth),
    );
    const desiredCamY = newPcy - canvasHeight * 0.54;
    const deadzoneY = 22;
    let targetCamY = sim.camY;
    if (Math.abs(desiredCamY - sim.camY) > deadzoneY) {
      targetCamY =
        desiredCamY > sim.camY
          ? desiredCamY - deadzoneY
          : desiredCamY + deadzoneY;
    }
    targetCamY = clamp(
      targetCamY,
      0,
      Math.max(0, sim.levelData.height - canvasHeight),
    );

    sim.camX = approach(sim.camX, targetCamX, 6.5, dt);
    sim.camY = approach(sim.camY, targetCamY, 5.5, dt);

    // Decay VFX timers
    if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
    if (sim.chromaticTimer > 0) {
      sim.chromaticTimer = Math.max(0, sim.chromaticTimer - dt);
    }
    if (sim.flashAlpha > 0) sim.flashAlpha = Math.max(0, sim.flashAlpha - dt * 1.4);

    // Periodic HUD sync (10Hz) so React doesn't re-render 60fps
    sim.hudSyncAccum += dt;
    if (sim.hudSyncAccum >= 0.1) {
      sim.hudSyncAccum = 0;
      syncHudFromSim(sim);
    }

    lastJumpHeldRef.current = jumpHeld;
  };

  // --- RENDER PIPELINE (480x270 OFFSCREEN PIXEL BUFFER + CHROMATIC SLIPSTREAM POST-PASS) ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    const sim = simRef.current;
    if (!sim) return;

    // Ensure crisp 480x270 native canvas buffer
    if (ctx.canvas.width !== canvasWidth || ctx.canvas.height !== canvasHeight) {
      ctx.canvas.width = canvasWidth;
      ctx.canvas.height = canvasHeight;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;

    if (!offscreenRef.current) {
      const c = document.createElement('canvas');
      c.width = canvasWidth;
      c.height = canvasHeight;
      offscreenRef.current = c;
    }
    if (!scanlineRef.current) {
      scanlineRef.current = createScanlineOverlay(canvasWidth, canvasHeight);
    }

    const sctx = offscreenRef.current.getContext('2d');
    if (!sctx) return;
    sctx.imageSmoothingEnabled = false;
    sctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 1. Deep Void sky backdrop
    sctx.fillStyle = THEME.deepVoid;
    sctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Parallax scrolling Astral Ruins Backdrop (respecting original aspect ratio)
    const bgImg = assets['astral_ruins_bg'];
    const bgW = getConfig('assetBgWidth');
    const bgH = getConfig('assetBgHeight');
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const parallaxX = Math.floor((sim.camX * 0.28) % bgW);
      const parallaxY = Math.floor(-sim.camY * 0.14);
      sctx.drawImage(bgImg, -parallaxX, parallaxY, bgW, bgH);
      sctx.drawImage(bgImg, -parallaxX + bgW, parallaxY, bgW, bgH);
      sctx.save();
      sctx.globalAlpha = 0.48;
      drawDistantSkyline(sctx, sim.camX, sim.camY, canvasWidth, canvasHeight, sim.time);
      sctx.restore();
    } else {
      drawDistantSkyline(sctx, sim.camX, sim.camY, canvasWidth, canvasHeight, sim.time);
      // Procedural twilight ruin silhouettes fallback
      sctx.fillStyle = THEME.midBg;
      for (let i = 0; i < 6; i++) {
        const ax = Math.floor(((i * 96 - sim.camX * 0.25) % (canvasWidth + 96) + canvasWidth + 96) % (canvasWidth + 96)) - 48;
        sctx.fillRect(ax, 120, 18, 150);
        sctx.fillRect(ax + 48, 120, 18, 150);
        sctx.fillRect(ax, 114, 66, 12);
      }
    }

    // Twinkling pixel stars
    for (const st of starsRef.current) {
      const sx = Math.floor(((st.x - sim.camX * 0.12) % canvasWidth + canvasWidth) % canvasWidth);
      const twinkle = Math.sin(sim.time * st.speed + st.phase);
      if (twinkle > -0.2) {
        sctx.fillStyle = st.bright && twinkle > 0.55 ? THEME.starlightCyan : THEME.lyraPurple;
        sctx.fillRect(sx, st.y, 1, 1);
      }
    }

    // Pixel-snapped camera transform + micro screen shake
    const shakeX =
      sim.shakeTimer > 0
        ? Math.round((Math.random() * 2 - 1) * sim.shakeIntensity)
        : 0;
    const shakeY =
      sim.shakeTimer > 0
        ? Math.round((Math.random() * 2 - 1) * sim.shakeIntensity)
        : 0;
    const camX = Math.round(sim.camX) + shakeX;
    const camY = Math.round(sim.camY) + shakeY;

    sctx.save();
    sctx.translate(-camX, -camY);

    // 1a. Drifting astral pollen / firefly motes
    for (const mote of sim.ambientMotes) {
      if (mote.x < camX - 8 || mote.x > camX + canvasWidth + 8) continue;
      if (mote.y < camY - 8 || mote.y > camY + canvasHeight + 8) continue;
      const shimmer = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(sim.time * 2.8 + mote.phase));
      sctx.save();
      sctx.globalAlpha = shimmer;
      sctx.fillStyle = mote.color;
      sctx.fillRect(Math.round(mote.x), Math.round(mote.y), mote.size, mote.size);
      sctx.restore();
    }

    // 1b. Scenery props behind everything (pillars, flora, lanterns, signs, banners...)
    const decorList = sim.levelData.decor ?? [];
    for (const d of decorList) {
      if (d.layer !== 'back') continue;
      if (d.x < camX - 24 || d.x > camX + canvasWidth + 24) continue;
      drawDecor(sctx, d, sim.time);
    }

    // 2. Wind Tunnels (behind platforms & characters)
    for (const wt of sim.levelData.windTunnels) {
      if (!wt.pulse) {
        drawWindTunnel(sctx, wt, sim.time);
        continue;
      }
      // Pulsing gust: faint outline while resting, a flickering shimmer as a warning, full wind when on
      const gp = gustPhase(wt, sim.time);
      sctx.save();
      if (gp.active) {
        // fade out gently in the last 0.25s so you can read it ending
        const left = wt.pulse.on - ((((sim.time + (wt.pulse.phase ?? 0)) % wt.pulse.period) + wt.pulse.period) % wt.pulse.period);
        sctx.globalAlpha = left < 0.3 ? 0.55 + 0.45 * (left / 0.3) : 1;
        drawWindTunnel(sctx, wt, sim.time);
      } else {
        sctx.globalAlpha = gp.warn ? 0.28 + 0.22 * (0.5 + 0.5 * Math.sin(sim.time * 22)) : 0.1;
        drawWindTunnel(sctx, wt, sim.time * (gp.warn ? 0.4 : 0));
        // dotted frame so the gust area is always readable
        sctx.globalAlpha = gp.warn ? 0.9 : 0.4;
        sctx.fillStyle = THEME.zephyrusEmerald;
        for (let dx = 0; dx < wt.w; dx += 6) {
          sctx.fillRect(Math.round(wt.x + dx), Math.round(wt.y), 2, 1);
          sctx.fillRect(Math.round(wt.x + dx), Math.round(wt.y + wt.h - 1), 2, 1);
        }
        for (let dy = 0; dy < wt.h; dy += 6) {
          sctx.fillRect(Math.round(wt.x), Math.round(wt.y + dy), 1, 2);
          sctx.fillRect(Math.round(wt.x + wt.w - 1), Math.round(wt.y + dy), 1, 2);
        }
      }
      sctx.restore();
    }

    // 3. Platforms (Solid stone masonry & Harmonic Ghost bridges)
    const ghostMax = getConfig('ghostSolidDuration') * (assistOnRef.current ? 1.22 : 1.0);
    for (const plat of sim.levelData.platforms) {
      if (plat.hidden) {
        const t = sim.ghostTimers[plat.id] ?? 0;
        if (t > 0) {
          // Revealed by Lumen Sight: draw like a ghost bridge
          drawHarmonicPlatform(
            sctx, plat.x, plat.y, plat.w, plat.h, t, LIGHT_DURATION, sim.time,
          );
        } else if (abilitiesRef.current.light) {
          // Faint shimmer hints that something is hidden here
          sctx.save();
          sctx.globalAlpha = 0.14 + 0.1 * Math.sin(sim.time * 3 + plat.x);
          sctx.fillStyle = THEME.starlightCyan;
          for (let hx = 0; hx < plat.w; hx += 8) {
            sctx.fillRect(Math.round(plat.x + hx), Math.round(plat.y), 3, 1);
          }
          sctx.restore();
        }
      } else if (plat.crumble) {
        const st = sim.crumbles[plat.id];
        if (st && st.gone > 0) {
          // Gone: show only a faint dotted outline so you can plan the return
          sctx.save();
          sctx.globalAlpha = 0.18;
          sctx.fillStyle = THEME.tileHighlight;
          for (let hx = 0; hx < plat.w; hx += 6) {
            sctx.fillRect(Math.round(plat.x + hx), Math.round(plat.y), 2, 1);
          }
          sctx.restore();
        } else {
          const shaking = !!st && st.shake >= 0;
          const jx = shaking ? Math.round(Math.sin(sim.time * 90) * 1.2) : 0;
          sctx.save();
          sctx.translate(jx, 0);
          drawStonePlatform(sctx, plat.x, plat.y, plat.w, plat.h);
          // Cracks so you can tell it will crumble
          sctx.fillStyle = shaking ? THEME.hazardBright : THEME.deepVoid;
          for (let cx = 6; cx < plat.w - 4; cx += 14) {
            sctx.fillRect(Math.round(plat.x + cx), Math.round(plat.y + 2), 1, 4);
            sctx.fillRect(Math.round(plat.x + cx + 1), Math.round(plat.y + 5), 1, 3);
          }
          sctx.restore();
        }
      } else if (plat.harmonic) {
        drawHarmonicPlatform(
          sctx,
          plat.x,
          plat.y,
          plat.w,
          plat.h,
          sim.ghostTimers[plat.id] ?? 0,
          ghostMax,
          sim.time,
        );
      } else if (plat.breakable) {
        if (!sim.broken[plat.id]) {
          // Crystal wall: violet crystal slab with cyan veins that glimmer (the blade can shatter it)
          sctx.fillStyle = THEME.lyraPurple;
          sctx.fillRect(Math.round(plat.x), Math.round(plat.y), Math.round(plat.w), Math.round(plat.h));
          sctx.fillStyle = THEME.lyraViolet;
          sctx.fillRect(Math.round(plat.x), Math.round(plat.y), 3, Math.round(plat.h));
          sctx.fillStyle = THEME.deepVoid;
          sctx.fillRect(Math.round(plat.x + plat.w - 3), Math.round(plat.y), 3, Math.round(plat.h));
          for (let vy = 6; vy < plat.h - 4; vy += 13) {
            sctx.fillStyle = THEME.starlightCyan;
            const glint = Math.sin(sim.time * 3 + vy) > 0.6 ? 2 : 1;
            sctx.fillRect(Math.round(plat.x + 4), Math.round(plat.y + vy), Math.round(plat.w - 8), glint);
            sctx.fillRect(Math.round(plat.x + 6 + (vy % 5)), Math.round(plat.y + vy + 2), 2, 5);
          }
          glow2(sctx, plat.x + plat.w / 2, plat.y + plat.h / 2, plat.h / 2);
        }
      } else if (plat.move) {
        // Moving platform: faint dotted track + stone slab with a glowing emerald underside
        const m = plat.move;
        const bx = sim.movers.find((q) => q.plat === plat)?.bx ?? plat.x;
        const by = sim.movers.find((q) => q.plat === plat)?.by ?? plat.y;
        sctx.save();
        sctx.globalAlpha = 0.22;
        sctx.fillStyle = THEME.zephyrusEmerald;
        const steps = Math.ceil(Math.hypot(m.dx, m.dy) / 8);
        for (let i = 0; i <= steps; i++) {
          const k = steps ? i / steps : 0;
          sctx.fillRect(Math.round(bx + plat.w / 2 + m.dx * k), Math.round(by + plat.h / 2 + m.dy * k), 2, 2);
        }
        sctx.restore();
        drawStonePlatform(sctx, plat.x, plat.y, plat.w, plat.h);
        sctx.fillStyle = THEME.zephyrusEmerald;
        sctx.fillRect(Math.round(plat.x + 2), Math.round(plat.y + plat.h - 2), Math.round(plat.w - 4), 1);
        sctx.fillStyle = THEME.zephyrusHighlight;
        for (let hx = 6; hx < plat.w - 4; hx += 12) {
          sctx.fillRect(Math.round(plat.x + hx), Math.round(plat.y + plat.h), 1, 2 + Math.round(1 + Math.sin(sim.time * 8 + hx)));
        }
      } else {
        drawStonePlatform(sctx, plat.x, plat.y, plat.w, plat.h);
      }
    }

    // 4. Void Thorn Spikes (tiled proportionally without distortion)
    const spW = getConfig('assetSpikesWidth');
    const spH = getConfig('assetSpikesHeight');
    const spikeImg = assets['void_spikes'];
    for (const hz of sim.levelData.hazards) {
      const count = Math.max(1, Math.ceil(hz.w / spW));
      sctx.save();
      sctx.beginPath();
      sctx.rect(Math.round(hz.x), Math.round(hz.y - 2), Math.round(hz.w), Math.round(hz.h + 2));
      sctx.clip();
      for (let i = 0; i < count; i++) {
        const dx = Math.round(hz.x + i * spW);
        const dy = Math.round(hz.y + hz.h - spH);
        drawAsset(sctx, spikeImg, dx, dy, spW, spH, (c) => {
          c.fillStyle = THEME.hazardDark;
          c.fillRect(dx, dy + spH - 4, spW, 4);
          c.fillStyle = THEME.hazardBright;
          for (let t = 0; t < 3; t++) {
            const tx = dx + t * 8 + 4;
            c.fillRect(tx - 2, dy + 8, 5, 4);
            c.fillRect(tx - 1, dy + 4, 3, 4);
            c.fillRect(tx, dy + 1, 1, 3);
          }
        });
      }
      sctx.restore();
    }

    // 4b. Abyssal mist drifting along the stage floor
    drawAbyssMist(sctx, camX, sim.levelData.width, sim.levelData.height, canvasWidth, sim.time);

    // 5. Constellation Checkpoints
    for (const cp of sim.levelData.checkpoints) {
      const cpActive = Boolean(sim.activatedCheckpoints[cp.id]);
      drawCheckpoint(sctx, cp.x, cp.y, cpActive, sim.time);
      if (cpActive) {
        for (let k = 0; k < 3; k++) {
          const t = (sim.time * 0.9 + k * 0.33) % 1;
          const ex = Math.round(cp.x + Math.sin(sim.time * 3 + k * 2.1) * 5);
          const ey = Math.round(cp.y - 28 - t * 16);
          sctx.fillStyle = k % 2 === 0 ? THEME.zephyrusHighlight : THEME.starlightCyan;
          sctx.fillRect(ex, ey, 1, 1);
        }
      }
    }

    // 6. Goal Shrine Portal (faint sealed aura on the boss stage until the Warden falls)
    const portalVisible = !sim.boss || sim.boss.mode === 'dead';
    const portalW = getConfig('assetPortalWidth');
    const portalH = getConfig('assetPortalHeight');
    const portalX = Math.round(sim.levelData.goal.x - portalW / 2);
    const portalY = Math.round(sim.levelData.goal.y - portalH);
    const portalCy = sim.levelData.goal.y - portalH / 2;
    sctx.save();
    if (!portalVisible) {
      sctx.globalAlpha = 0.22 + 0.08 * Math.sin(sim.time * 4);
      drawPixelCircle(sctx, sim.levelData.goal.x, portalCy, 14, THEME.lyraPurple);
      sctx.fillStyle = THEME.lyraViolet;
      sctx.fillRect(Math.round(sim.levelData.goal.x) - 3, Math.round(portalCy) - 2, 6, 5);
      sctx.fillStyle = '#FF4F93';
      sctx.fillRect(Math.round(sim.levelData.goal.x) - 1, Math.round(portalCy) - 1, 2, 3);
    } else {
      const shrinePulse = 18 + Math.round(Math.sin(sim.time * 4) * 4);
      drawPixelCircle(sctx, sim.levelData.goal.x, portalCy, shrinePulse, THEME.zephyrusEmerald);
      drawPixelCircle(sctx, sim.levelData.goal.x, portalCy, shrinePulse + 6, THEME.lyraPurple);
      drawAsset(
        sctx,
        assets['astral_portal'],
        portalX,
        portalY,
        portalW,
        portalH,
        (c) => {
          c.fillStyle = THEME.tileEdge;
          c.fillRect(portalX, portalY, portalW, portalH);
          c.fillStyle = THEME.starlightCyan;
          c.fillRect(portalX + 6, portalY + 10, portalW - 12, portalH - 12);
        },
      );
      for (let v = 0; v < 4; v++) {
        const ang = sim.time * 2.6 + (v * Math.PI) / 2;
        const vr = 10 + 5 * Math.sin(sim.time * 3 + v);
        const vx = Math.round(sim.levelData.goal.x + Math.cos(ang) * vr);
        const vy = Math.round(portalCy + Math.sin(ang) * (vr * 0.7));
        sctx.fillStyle = v % 2 === 0 ? THEME.zephyrusHighlight : THEME.starlightCyan;
        sctx.fillRect(vx, vy, 2, 2);
      }
    }
    sctx.restore();

    // 7. Frequency Crystals
    const cryW = getConfig('assetCrystalWidth');
    const cryH = getConfig('assetCrystalHeight');
    const cryImg = assets['harmonic_crystal'];
    for (const cry of sim.crystals) {
      const bob = Math.round(Math.sin(sim.time * 3.5 + cry.x * 0.05) * 2);
      const isTuned = cry.tunedTimer > 0;
      const cx = Math.round(cry.x);
      const cy = Math.round(cry.y + bob);

      if (isTuned) {
        const ring1 = 15 + Math.round(Math.sin(sim.time * 10) * 2);
        const ring2 = 21 + Math.round(Math.cos(sim.time * 8) * 2);
        drawPixelCircle(sctx, cx, cy, ring1, THEME.starlightCyan);
        drawPixelCircle(sctx, cx, cy, ring2, THEME.zephyrusEmerald);
        // Depleting tune arc
        drawPixelArc(
          sctx,
          cx,
          cy,
          25,
          cry.tunedTimer / Math.max(0.1, cry.maxTune),
          THEME.zephyrusHighlight,
        );
      } else {
        drawPixelCircle(sctx, cx, cy, 13, THEME.lyraViolet);
      }

      drawAsset(
        sctx,
        cryImg,
        Math.round(cx - cryW / 2),
        Math.round(cy - cryH / 2),
        cryW,
        cryH,
        (c) => {
          c.fillStyle = isTuned ? THEME.starlightCyan : THEME.lyraPurple;
          c.fillRect(cx - 5, cy - 11, 10, 22);
        },
      );

      if (isTuned) {
        sctx.fillStyle = THEME.starlightCyan;
        sctx.fillRect(cx - 1, cy - 2, 2, 4);
      }
    }

    // 8. Starlight Shards
    const shW = getConfig('assetShardWidth');
    const shH = getConfig('assetShardHeight');
    const shImg = assets['starlight_shard'];
    for (const sh of sim.levelData.shards) {
      if (sim.collectedShards[sh.id]) continue;
      const bob = Math.round(Math.sin(sim.time * 4.2 + sh.x * 0.08) * 2.5);
      const sx = Math.round(sh.x);
      const sy = Math.round(sh.y + bob);
      drawPixelCircle(sctx, sx, sy, 9, 'rgba(224, 247, 255, 0.35)');
      drawAsset(
        sctx,
        shImg,
        Math.round(sx - shW / 2),
        Math.round(sy - shH / 2),
        shW,
        shH,
        (c) => {
          c.fillStyle = THEME.starlightCyan;
          c.fillRect(sx - 3, sy - 3, 6, 6);
        },
      );
    }

    // 9. Patrolling Void Sentinels (facing travel direction via scale(-1, 1))
    const senW = getConfig('assetSentinelWidth');
    const senH = getConfig('assetSentinelHeight');
    const senImg = assets['void_sentinel'];
    for (const sen of sim.sentinels) {
      const sx = Math.round(sen.x - senW / 2);
      const sy = Math.round(sen.y - senH / 2);
      drawPixelCircle(sctx, sen.x, sen.y, 12, THEME.hazardDark);
      sctx.save();
      if (sen.dir < 0) {
        sctx.translate(sx + senW / 2, sy);
        sctx.scale(-1, 1);
        drawAsset(sctx, senImg, -senW / 2, 0, senW, senH, (c) => {
          c.fillStyle = THEME.hazardBright;
          c.fillRect(-senW / 2 + 2, 2, senW - 4, senH - 4);
        });
      } else {
        drawAsset(sctx, senImg, sx, sy, senW, senH, (c) => {
          c.fillStyle = THEME.hazardBright;
          c.fillRect(sx + 2, sy + 2, senW - 4, senH - 4);
        });
      }
      sctx.restore();
      // Glowing eye pixel facing travel direction
      sctx.fillStyle = '#FF4F93';
      sctx.fillRect(Math.round(sen.x + sen.dir * 4), Math.round(sen.y - 1), 2, 2);
    }

    // 9b. The Crown Warden: pillars first, then the big tinted sentinel with a crown
    if (sim.boss && sim.levelData.boss) {
      const b = sim.boss;
      const bd = sim.levelData.boss;
      for (const q of b.pillars) {
        const x0 = Math.round(q.x - 13);
        if (q.age < 0) continue;
        if (q.age < q.tele) {
          // Telegraph: a thin warning line that widens and flashes as the strike gets close
          const k = q.age / q.tele;
          const flick = k > 0.6 ? (Math.floor(sim.time * 18) % 2 === 0 ? 1 : 0.5) : 0.7;
          sctx.save();
          sctx.globalAlpha = 0.18 + 0.3 * k;
          sctx.fillStyle = '#FF4F93';
          const hw = Math.round(2 + 11 * k);
          sctx.fillRect(Math.round(q.x) - hw, 0, hw * 2, bd.floorY);
          sctx.globalAlpha = flick;
          sctx.fillStyle = '#FFD86B';
          sctx.fillRect(Math.round(q.x) - 13, bd.floorY - 2, 26, 2);
          sctx.fillRect(x0, bd.floorY - 2, 3, 6);
          sctx.fillRect(x0 + 23, bd.floorY - 2, 3, 6);
          sctx.restore();
        } else {
          // Strike!
          sctx.save();
          sctx.fillStyle = '#FFFFFF';
          sctx.fillRect(Math.round(q.x) - 12, 0, 24, bd.floorY);
          sctx.fillStyle = THEME.starlightCyan;
          sctx.fillRect(Math.round(q.x) - 7, 0, 14, bd.floorY);
          sctx.fillStyle = '#FF4F93';
          sctx.fillRect(x0, 0, 2, bd.floorY);
          sctx.fillRect(x0 + 24, 0, 2, bd.floorY);
          sctx.restore();
        }
      }
      if (b.mode !== 'dead') {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        const open = b.mode === 'open';
        // Cached tinted copy of the sentinel art (purple wash), plus a white one for hit flashes
        const cacheKey = '__bossTint';
        const w = BOSS_DRAW_W;
        const h = BOSS_DRAW_H;
        const store = bossSpriteRef.current;
        const img = assets['void_sentinel'];
        if (!store[cacheKey] && img && img.complete && img.naturalWidth > 0) {
          const mk = (color: string) => {
            const cv = document.createElement('canvas');
            cv.width = w;
            cv.height = h;
            const c = cv.getContext('2d')!;
            c.drawImage(img, 0, 0, w, h);
            c.globalCompositeOperation = 'source-atop';
            c.fillStyle = color;
            c.fillRect(0, 0, w, h);
            return cv;
          };
          store[cacheKey] = mk('rgba(163, 85, 245, 0.5)');
          store['__bossWhite'] = mk('rgba(255, 255, 255, 0.95)');
        }
        // soft glow behind it
        drawPixelCircle(sctx, bx, by, 34, open ? THEME.starlightCyan : THEME.lyraPurple);
        drawPixelCircle(sctx, bx, by, 40, THEME.hazardDark);
        sctx.save();
        const face = b.x < 240 ? -1 : 1; // looks toward the middle of the arena
        sctx.translate(bx, by - Math.round(h / 2));
        if (face < 0) sctx.scale(-1, 1);
        sctx.translate(-Math.round(w / 2), 0);
        const raw = store[cacheKey];
        if (raw) {
          // Base art, then the purple tint copy over it
          sctx.drawImage(img!, 0, 0, w, h);
          sctx.drawImage(raw, 0, 0);
          if (b.flash > 0 && Math.floor(sim.time * 30) % 2 === 0) sctx.drawImage(store['__bossWhite'], 0, 0);
        } else {
          sctx.fillStyle = THEME.lyraPurple;
          sctx.fillRect(2, 2, w - 4, h - 4);
        }
        sctx.restore();
        // Pixel crown
        sctx.fillStyle = '#FFD86B';
        sctx.fillRect(bx - 12, by - 36, 24, 4);
        for (let i = 0; i < 5; i++) {
          sctx.fillRect(bx - 12 + i * 6, by - 42 + (i % 2 === 0 ? 0 : 2), 3, 7);
        }
        sctx.fillStyle = '#FF4F93';
        sctx.fillRect(bx - 1, by - 40, 2, 2);
        // Core: dull while shielded, bright cyan and pulsing when open (that is your target!)
        const pulseR = open ? 6 + Math.round(Math.sin(sim.time * 10) * 1.5) : 4;
        drawPixelCircle(sctx, bx, by + 2, pulseR, open ? '#FFFFFF' : THEME.lyraViolet);
        sctx.fillStyle = open ? THEME.starlightCyan : THEME.lyraPurple;
        sctx.fillRect(bx - 3, by - 1, 6, 6);
        // Rotating rune orbit dots reflecting current phase
        const runeCount = b.phase === 3 ? 6 : b.phase === 2 ? 5 : 4;
        const runeCol = b.phase === 3 ? '#FF4F93' : b.phase === 2 ? '#FFD86B' : THEME.lyraPurple;
        for (let r = 0; r < runeCount; r++) {
          const ang = sim.time * (1.8 + b.phase * 0.7) + (r * Math.PI * 2) / runeCount;
          const rx = Math.round(bx + Math.cos(ang) * 32);
          const ry = Math.round(by + Math.sin(ang) * 26);
          sctx.fillStyle = runeCol;
          sctx.fillRect(rx - 1, ry - 1, 2, 2);
        }
        if (open) {
          // Depleting exposure countdown arc + little chevrons pointing at the core
          drawPixelArc(sctx, bx, by + 2, 16, clamp(b.timer / 6.5, 0, 1), THEME.starlightCyan);
          sctx.fillStyle = THEME.zephyrusHighlight;
          const t2 = Math.floor(sim.time * 6) % 2;
          sctx.fillRect(bx - 22 - t2, by + 1, 3, 1);
          sctx.fillRect(bx + 19 + t2, by + 1, 3, 1);
        }
      }
    }

    // 10. Active Harmonic Pulses & Link Tethers
    for (const pulse of sim.pulses) {
      const r = Math.floor(pulse.radius);
      const primaryColor = pulse.surged ? THEME.zephyrusEmerald : THEME.starlightCyan;
      const echoColor = pulse.surged ? THEME.zephyrusHighlight : THEME.lyraPurple;
      drawPixelCircle(sctx, pulse.x, pulse.y, r, primaryColor);
      if (r > 5) {
        drawPixelCircle(sctx, pulse.x, pulse.y, r - 3, echoColor);
      }
      if (r > 12) {
        drawPixelCircle(sctx, pulse.x, pulse.y, r - 8, THEME.lyraViolet);
      }
    }
    for (const th of sim.tethers) {
      sctx.save();
      sctx.globalAlpha = clamp((th.life / th.maxLife) * 0.85, 0, 1);
      drawPixelLine(sctx, th.x0, th.y0, th.x1, th.y1, th.color, 1);
      sctx.restore();
    }

    // 11. Emerald Wind Ribbons (pixel-stepped polyline)
    if (sim.ribbons.length >= 2) {
      for (let i = 1; i < sim.ribbons.length; i++) {
        const a = sim.ribbons[i - 1];
        const b = sim.ribbons[i];
        const ratio = b.life / Math.max(0.01, b.maxLife);
        const col = b.surge
          ? ratio > 0.5
            ? THEME.starlightCyan
            : THEME.zephyrusEmerald
          : ratio > 0.5
            ? THEME.zephyrusHighlight
            : THEME.zephyrusJade;
        drawPixelLine(sctx, a.x, a.y, b.x, b.y, col, ratio > 0.6 ? 2 : 1);
      }
    }

    // 12. Zephyrus Dash Afterimages
    const pW = getConfig('playerHitboxWidth');
    const pH = getConfig('playerHitboxHeight');
    const zDrawW = getConfig('assetZephyrusWidth');
    const zDrawH = getConfig('assetZephyrusHeight');
    const renderer = spriteRendererRef.current;

    if (renderer) {
      for (const ghost of sim.afterimages) {
        const alpha = clamp((ghost.life / ghost.maxLife) * 0.52, 0, 0.55);
        const gx = Math.round(ghost.x + pW / 2 - zDrawW / 2);
        const gy = Math.round(ghost.y + pH - zDrawH + 2);
        const tint = ghost.surge ? THEME.starlightCyan : THEME.zephyrusEmerald;
        sctx.save();
        sctx.globalAlpha = alpha;
        if (!ghost.facingRight) {
          sctx.translate(gx + zDrawW / 2, gy);
          sctx.scale(-1, 1);
          renderer.drawSilhouette(sctx, ghost.animState, -zDrawW / 2, 0, zDrawW, zDrawH, tint);
        } else {
          renderer.drawSilhouette(sctx, ghost.animState, gx, gy, zDrawW, zDrawH, tint);
        }
        sctx.restore();
      }
    }

    // 13. Zephyrus Protagonist (54x54 1:1 sprite anchored bottom-centered over 14x44 AABB)
    const invulnBlink = sim.invulnTimer > 0 && Math.floor(sim.time * 20) % 2 === 0;
    if (renderer && !invulnBlink) {
      const zx = Math.round(sim.px + pW / 2 - zDrawW / 2);
      const zy = Math.round(sim.py + pH - zDrawH + 2);
      sctx.save();
      if (!sim.facingRight) {
        sctx.translate(zx + zDrawW / 2, zy);
        sctx.scale(-1, 1);
        renderer.draw(sctx, sim.animState, -zDrawW / 2, 0, zDrawW, zDrawH, assets);
      } else {
        renderer.draw(sctx, sim.animState, zx, zy, zDrawW, zDrawH, assets);
      }
      sctx.restore();
    }

    // Surge Aim Telegraph Arrow during 3-frame hit-stop freeze!
    if (sim.hitStopFrames > 0) {
      drawAimTelegraph(
        sctx,
        sim.px + pW / 2,
        sim.py + pH / 2,
        sim.pendingSurgeDirX,
        sim.pendingSurgeDirY,
      );
    }

    // 14. Lyra Astral Companion + 4 Orbiting Starlight Motes + Anchor Lock
    const lyraW = getConfig('assetLyraWidth');
    const lyraH = getConfig('assetLyraHeight');
    const lx = Math.round(sim.lyraX);
    const ly = Math.round(sim.lyraY);

    if (sim.lyraAnchored) {
      // 4-point astral reticle lock & depleting Bresenham countdown ring
      const frac = sim.lyraAnchorTimer / Math.max(0.1, sim.lyraMaxAnchor);
      drawPixelArc(sctx, lx, ly, 16, frac, THEME.starlightCyan);
      drawPixelCircle(sctx, lx, ly, 13, THEME.lyraPurple);
      sctx.fillStyle = THEME.starlightCyan;
      sctx.fillRect(lx - 18, ly, 4, 1);
      sctx.fillRect(lx + 15, ly, 4, 1);
      sctx.fillRect(lx, ly - 18, 1, 4);
      sctx.fillRect(lx, ly + 15, 1, 4);
    }

    // Lumen Sight glow around Lyra
    if (sim.lightTimer > 0) {
      const frac = sim.lightTimer / LIGHT_DURATION;
      sctx.save();
      const grad = sctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
      grad.addColorStop(0, `rgba(224,247,255,${0.35 * frac})`);
      grad.addColorStop(1, 'rgba(224,247,255,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(lx - 120, ly - 120, 240, 240);
      sctx.restore();
    }

    // Starlight Ward bubble around Zephyrus
    if (sim.shieldTimer > 0) {
      const bx = Math.round(sim.px + pW / 2);
      const by = Math.round(sim.py + pH / 2);
      const blink = sim.shieldTimer < 1 && Math.floor(sim.time * 14) % 2 === 0;
      if (!blink) {
        drawPixelCircle(sctx, bx, by, 27, THEME.starlightCyan);
        drawPixelCircle(sctx, bx, by, 25, THEME.lyraPurple);
        sctx.save();
        sctx.globalAlpha = 0.12;
        sctx.fillStyle = THEME.starlightCyan;
        sctx.beginPath();
        sctx.arc(bx, by, 26, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();
      }
    }

    // 4 orbiting starlight pixel motes
    for (let m = 0; m < 4; m++) {
      const ang = sim.time * 3.4 + (m * Math.PI) / 2;
      const mx = Math.round(lx + Math.cos(ang) * 11);
      const my = Math.round(ly + Math.sin(ang) * 9);
      sctx.fillStyle = m % 2 === 0 ? THEME.starlightCyan : THEME.lyraPurple;
      sctx.fillRect(mx, my, 2, 2);
    }

    drawAsset(
      sctx,
      assets['lyra_companion'],
      Math.round(lx - lyraW / 2),
      Math.round(ly - lyraH / 2),
      lyraW,
      lyraH,
      (c) => {
        c.fillStyle = THEME.lyraPurple;
        c.fillRect(lx - 5, ly - 5, 10, 10);
        c.fillStyle = THEME.starlightCyan;
        c.fillRect(lx - 2, ly - 2, 4, 4);
      },
    );

    // 14a. Wind Blade 3-hit combo tracer + traveling Wind Waves
    if (sim.slashes.length > 0) {
      const pcxS = sim.px + getConfig('playerHitboxWidth') / 2 + (sim.facingRight ? 2 : -2);
      const pcyS = sim.py + getConfig('playerHitboxHeight') / 2 - 2;
      const N = 22;
      sctx.save();
      sctx.globalCompositeOperation = 'lighter';
      for (const sl of sim.slashes) {
        const TH0 = sl.step === 1 ? 64 : sl.step === 2 ? -95 : -80;
        const TH1 = sl.step === 1 ? -82 : sl.step === 2 ? 78 : 62;
        const R = sl.step === 2 ? SLICE_RADIUS + 6 : SLICE_RADIUS;
        const headU = Math.min(1, sl.t / SLICE_SWEEP);
        const nSeg = Math.max(1, Math.ceil(N * headU));
        for (let i = 0; i < nSeg; i++) {
          const u0 = i / N;
          const u1 = Math.min(headU, (i + 1) / N);
          if (u1 <= u0) continue;
          const born = u1 * SLICE_SWEEP;
          const age = sl.t - born;
          const fade = 1 - age / SLICE_TRAIL;
          if (fade <= 0) continue;
          const taper = Math.pow(u1, 0.7);
          const w = (sl.step === 2 ? 1.4 : 1) + (sl.step === 2 ? 7.5 : 6) * taper * (0.4 + 0.6 * fade);
          const a0 = ((TH0 + (TH1 - TH0) * u0) * Math.PI) / 180;
          const a1 = ((TH0 + (TH1 - TH0) * u1) * Math.PI) / 180;
          const quad = (rOut: number, rIn: number) => {
            sctx.beginPath();
            sctx.moveTo(pcxS + sl.dir * rOut * Math.cos(a0), pcyS + rOut * Math.sin(a0));
            sctx.lineTo(pcxS + sl.dir * rOut * Math.cos(a1), pcyS + rOut * Math.sin(a1));
            sctx.lineTo(pcxS + sl.dir * rIn * Math.cos(a1), pcyS + rIn * Math.sin(a1));
            sctx.lineTo(pcxS + sl.dir * rIn * Math.cos(a0), pcyS + rIn * Math.sin(a0));
            sctx.closePath();
            sctx.fill();
          };
          sctx.fillStyle = sl.step === 2 ? THEME.starlightCyan : '#2CE88A';
          sctx.globalAlpha = 0.16 * fade;
          quad(R + w + 4, R - w - 4);
          sctx.fillStyle = '#2CE88A';
          sctx.globalAlpha = 0.52 * fade;
          quad(R + w, R - w * 0.6);
          sctx.fillStyle = '#E8FFF2';
          sctx.globalAlpha = 0.95 * fade;
          quad(R + w * 0.45, R - w * 0.1);
        }
        if (sl.t < SLICE_SWEEP + 0.05) {
          const th = ((TH0 + (TH1 - TH0) * headU) * Math.PI) / 180;
          const tx = pcxS + sl.dir * R * Math.cos(th);
          const ty = pcyS + R * Math.sin(th);
          sctx.globalAlpha = 0.9;
          sctx.fillStyle = '#FFFFFF';
          sctx.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 3, 3);
          sctx.globalAlpha = 0.35;
          sctx.fillStyle = '#2CE88A';
          sctx.fillRect(Math.round(tx) - 3, Math.round(ty), 7, 1);
          sctx.fillRect(Math.round(tx), Math.round(ty) - 3, 1, 7);
        }
      }
      sctx.restore();
    }

    // Traveling Wind-Wave projectiles (3rd combo finisher)
    for (const w of sim.windWaves) {
      const fade = clamp(w.life / w.maxLife, 0, 1);
      const wx = Math.round(w.x);
      const wy = Math.round(w.y);
      sctx.save();
      sctx.globalCompositeOperation = 'lighter';
      sctx.globalAlpha = 0.45 * fade;
      sctx.fillStyle = THEME.zephyrusEmerald;
      for (let dy = -14; dy <= 14; dy += 2) {
        const bow = Math.round((1 - (dy * dy) / 210) * 8) * w.dir;
        sctx.fillRect(wx + bow - 3, wy + dy, 6, 2);
      }
      sctx.globalAlpha = 0.92 * fade;
      sctx.fillStyle = '#E8FFF2';
      for (let dy = -11; dy <= 11; dy += 2) {
        const bow = Math.round((1 - (dy * dy) / 145) * 9) * w.dir;
        sctx.fillRect(wx + bow - 1, wy + dy, 3, 2);
      }
      sctx.restore();
    }

    // 14b. Foreground scenery (grass tufts, hanging vines — honoring cut vine lengths)
    for (let idx = 0; idx < decorList.length; idx++) {
      const d = decorList[idx];
      if (d.layer !== 'front') continue;
      if (d.x < camX - 24 || d.x > camX + canvasWidth + 24) continue;
      const cutH = d.kind === 'vines' ? sim.cutVines[idx] : undefined;
      drawDecor(sctx, cutH !== undefined ? {...d, h: cutH} : d, sim.time);
    }

    // 15. Crisp Pixel Particles & Floating Feedback Popups
    for (const pt of sim.particles) {
      sctx.fillStyle = pt.color;
      sctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    for (const pop of sim.popups) {
      drawPixelPopupText(
        sctx,
        pop.text,
        pop.x,
        pop.y,
        pop.color,
        clamp(pop.life / Math.min(0.25, pop.maxLife * 0.45), 0, 1),
      );
    }

    sctx.restore();

    // 15b. Warden health bar + phase & core status label (screen space)
    if (sim.boss && sim.boss.mode !== 'enter' && sim.boss.mode !== 'dead') {
      const bw = 148;
      const bx0 = Math.round(canvasWidth / 2 - bw / 2);
      const roman = sim.boss.phase === 3 ? 'III' : sim.boss.phase === 2 ? 'II' : 'I';
      const bossStatus = sim.boss.mode === 'open' ? 'CORE OPEN!' : `PHASE ${roman}`;
      drawPixelPopupText(
        sctx,
        `CROWN WARDEN · ${bossStatus}`,
        canvasWidth / 2,
        10,
        sim.boss.mode === 'open' ? THEME.starlightCyan : '#FFD86B',
        1,
      );
      sctx.fillStyle = 'rgba(10, 6, 28, 0.84)';
      sctx.fillRect(bx0 - 2, 18, bw + 4, 9);
      const seg = bw / sim.boss.maxHp;
      for (let i = 0; i < sim.boss.maxHp; i++) {
        sctx.fillStyle = i < sim.boss.hp ? (sim.boss.phase === 3 ? '#FF4F93' : '#A355F5') : '#2A1D56';
        sctx.fillRect(Math.round(bx0 + i * seg + 1), 20, Math.round(seg - 2), 5);
      }
      sctx.fillStyle = '#FFD86B';
      sctx.fillRect(bx0 - 2, 17, bw + 4, 1);
      sctx.fillRect(bx0 - 2, 27, bw + 4, 1);
    }

    // 16. Virtual Pixel Reticle (desktop mouse mode only)
    if (
      gameStateRef.current.status === 'PLAYING' &&
      activeDialogueRef.current === null &&
      !isGameMenuOpenRef.current &&
      !isHowToPlayOpenRef.current &&
      !touchRef.current.usingTouch &&
      sim.cursorActive
    ) {
      drawVirtualReticle(
        sctx,
        sim.cursorX,
        sim.cursorY,
        sim.lyraAnchored,
        sim.pulseCooldown <= 0,
      );
    }

    // --- POST-PASS COMPOSITING TO VISIBLE CANVAS ---
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(offscreenRef.current, 0, 0);

    // Chromatic Slipstream Split on Aeolian Surge & Goal Shrine completion
    if (sim.chromaticTimer > 0) {
      const splitPx = sim.chromaticTimer > 0.12 ? 2 : 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(sim.chromaticTimer * 1.4, 0, 0.34);
      ctx.drawImage(offscreenRef.current, -splitPx, 0);
      ctx.drawImage(offscreenRef.current, splitPx, 0);
      ctx.restore();
    }

    // Brief emerald-mint or hazard flash
    if (sim.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = sim.flashColor;
      ctx.globalAlpha = sim.flashAlpha;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // Pre-baked 1px pixel scanline + deep-void corner vignette overlay
    if (scanlineRef.current) {
      ctx.drawImage(scanlineRef.current, 0, 0);
    }
  };

  // --- REF-CACHED GAME LOOP ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;

    // ---- Gamepad (Backbone / standard controller) --------------------------
    const showPadToast = (text: string) => {
      setPadToast(text);
      if (padToastTimerRef.current) window.clearTimeout(padToastTimerRef.current);
      padToastTimerRef.current = window.setTimeout(() => setPadToast(null), 2600);
    };
    const fireKey = (key: string, code: string) => {
      // Menus already move focus with the arrow keys, so we "press" them for the pad.
      window.dispatchEvent(new KeyboardEvent('keydown', {key, code, bubbles: true, cancelable: true}));
      window.dispatchEvent(new KeyboardEvent('keyup', {key, code, bubbles: true, cancelable: true}));
    };
    const isVisibleEl = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const topOverlayButtons = (): HTMLElement[] => {
      const overlays = Array.from(
        document.querySelectorAll<HTMLElement>('[data-playground-modal="true"], [role="alertdialog"], dialog[open]'),
      ).filter(isVisibleEl);
      if (!overlays.length) return [];
      // Prefer the overlay with the highest z-index (e.g. How to Play on top of the pause menu).
      overlays.sort((a, b) => (parseInt(getComputedStyle(a).zIndex) || 0) - (parseInt(getComputedStyle(b).zIndex) || 0));
      const top = overlays[overlays.length - 1];
      return Array.from(top.querySelectorAll<HTMLElement>('button:not([disabled])')).filter(isVisibleEl);
    };
    const navRepeat = {dir: '', nextAt: 0};

    const pollGamepad = () => {
      const pad = readGamepad();
      const prev = padPrevRef.current;
      padRef.current = pad;
      const edge = (k: keyof PadState) => Boolean(pad[k]) && !prev[k];

      // Connect / disconnect
      if (pad.connected && !prev.connected) {
        setPadConnected(true);
        setTouchOverridesPad(false);
        showPadToast('Controller connected');
      } else if (!pad.connected && prev.connected) {
        setPadConnected(false);
        setTouchOverridesPad(false);
        showPadToast('Controller disconnected');
      }

      const status = gameStateRef.current.status;
      const dialogueOpen = activeDialogueRef.current !== null;
      const menuOpen = isGameMenuOpenRef.current || isHowToPlayOpenRef.current;
      const overlayOpen =
        menuOpen || dialogueOpen || status === 'START' || status === 'LEVEL_COMPLETE' ||
        status === 'GAME_OVER' || status === 'VICTORY';

      if (pad.connected && overlayOpen) {
        // --- Menu navigation: D-pad / stick moves focus, A selects, B goes back ---
        const dir = pad.down ? 'down' : pad.up ? 'up' : pad.right ? 'right' : pad.left ? 'left' : '';
        const now = performance.now();
        let fire = '';
        if (dir) {
          if (dir !== navRepeat.dir) {
            fire = dir;
            navRepeat.nextAt = now + 380;
          } else if (now >= navRepeat.nextAt) {
            fire = dir;
            navRepeat.nextAt = now + 150;
          }
        }
        navRepeat.dir = dir;
        if (fire) {
          const map: Record<string, [string, string]> = {
            up: ['ArrowUp', 'ArrowUp'],
            down: ['ArrowDown', 'ArrowDown'],
            left: ['ArrowLeft', 'ArrowLeft'],
            right: ['ArrowRight', 'ArrowRight'],
          };
          fireKey(map[fire][0], map[fire][1]);
        }

        if (edge('jump')) {
          // A
          if (dialogueOpen && !menuOpen) {
            fireKey('Enter', 'Enter');
          } else {
            const buttons = topOverlayButtons();
            const active = document.activeElement as HTMLElement | null;
            const target = active && buttons.includes(active) ? active : buttons[0];
            target?.click();
          }
        }
        if (edge('dash') || edge('back')) {
          // B (or Back/Select): go back / close
          if (dialogueOpen && !menuOpen) {
            fireKey('Escape', 'Escape');
          } else {
            const buttons = topOverlayButtons();
            const back = buttons.find((b) => b.hasAttribute('data-pad-back'));
            back?.click();
          }
        }
      }

      if (pad.connected && edge('start')) {
        // Start: open / close the pause menu (while playing)
        if (status === 'PLAYING' && !dialogueOpen) {
          if (isHowToPlayOpenRef.current) setIsHowToPlayOpen(false);
          else setIsGameMenuOpen((prevOpen) => !prevOpen);
        }
      }

      // --- Gameplay actions: feed the same "edge" flags the keyboard uses ---
      const playingNow = status === 'PLAYING' && !dialogueOpen && !menuOpen;
      if (pad.connected && playingNow) {
        const k = extraKeysRef.current;
        if (edge('dash')) k.dashEdge = true;
        if (edge('pulse')) k.pulseEdge = true;
        if (edge('anchor')) k.anchorEdge = true;
        if (edge('ward')) k.wardEdge = true;
        if (edge('light')) k.lightEdge = true;
        if (edge('heal')) k.healEdge = true;
        if (edge('slice')) k.sliceEdge = true;
      }

      // Using the controller again hides the touch buttons.
      if (pad.connected && padHasActivity(pad) && !padHasActivity(prev)) {
        setTouchOverridesPad(false);
      }

      padPrevRef.current = pad;
    };

    const loop = (time: number) => {
      pollGamepad();

      // --- GLOBAL PAUSE / ESCAPE HANDLER ---
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else if (isGameMenuOpenRef.current) {
            setIsGameMenuOpen(false);
          } else if (activeDialogueRef.current !== null) {
            // Escape during active dialogue is handled directly by DialogueBox (skip)
          } else if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen(true);
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            returnToTitleScreen();
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [exitChat, inputRef, returnToTitleScreen]);

  // Auto-focus primary CTA buttons on overlays
  const resumeBtnRef = useAutoFocus<HTMLButtonElement>(
    isGameMenuOpen && !isHowToPlayOpen,
  );
  const stageClearBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'LEVEL_COMPLETE',
  );
  const retryBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'GAME_OVER',
  );
  const victoryBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'VICTORY' && activeDialogue === null,
  );
  const closeHtpBtnRef = useAutoFocus<HTMLButtonElement>(isHowToPlayOpen);

  // Multi-Track Music Selection (Single-Active-Track Enforcement)
  const activeMusicUrl =
    gameState.status === 'START'
      ? MUSIC_TRACKS.title
      : gameState.status === 'LEVEL_COMPLETE' || gameState.status === 'VICTORY'
        ? MUSIC_TRACKS.victory
        : gameState.status === 'PLAYING' &&
            activeDialogue?.context === 'stage1_intro'
          ? MUSIC_TRACKS.title
          : gameState.level <= 3
            ? MUSIC_TRACKS.stage1
            : MUSIC_TRACKS.stageAscent;

  const isMusicPlaying =
    assetsReady &&
    !isGameMenuOpen &&
    gameState.status !== 'GAME_OVER' &&
    !(gameState.status === 'PLAYING' && isHowToPlayOpen);

  return (
    <div
      className="app-viewport overflow-hidden touch-none flex flex-col bg-[#090614] text-[#E0F7FF]"
      style={{
        fontFamily: THEME.bodyFont,
        // Keep the HUD and stage out of notches / camera holes / gesture areas.
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}>
      {/* Multi-Track Background Music (Title / Stage 1 / Stages 2-3 / Victory) */}
      <BackgroundMusic
        url={activeMusicUrl}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={musicVolume}
      />

      {/* Controller connected / disconnected toast */}
      {padToast && (
        <div
          role="status"
          data-testid="controller-toast"
          className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-[70] px-3 py-1.5 rounded-md bg-[#120C29]/95 border-2 border-[#2CE88A] text-[11px] sm:text-xs tracking-widest text-[#A8FFD2] shadow-[0_0_20px_rgba(44,232,138,0.35)] whitespace-nowrap"
          style={{fontFamily: THEME.displayFont}}>
          {padToast.toUpperCase()}
        </div>
      )}

      {/* Loading Screen */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090614] text-[#A8FFD2] gap-3">
          <Sparkles className="animate-pulse text-[#2CE88A]" size={32} />
          <div
            className="text-sm sm:text-base tracking-widest uppercase"
            style={{fontFamily: THEME.displayFont}}>
            Tuning Astral Ruins...
          </div>
        </div>
      )}

      {/* Compact Top HUD Header (<= 56px landscape, 0px overflow at 360px, Menu exclusively top-right) */}
      <header className="w-full max-w-full overflow-x-hidden shrink-0 z-20 bg-[#120C29]/95 border-b border-[#39286E] px-2 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
        {/* Left/Center Compact Readouts */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          {/* Wind Hearts */}
          <div
            className="flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 whitespace-nowrap"
            aria-label={`Wind Hearts: ${hud.lives}`}>
            {Array.from({length: hud.maxLives}).map((_, idx) => (
              <span
                key={idx}
                className={`inline-block w-2.5 h-2.5 rotate-45 border ${
                  idx < hud.lives
                    ? 'bg-[#2CE88A] border-[#A8FFD2] shadow-[0_0_5px_#2CE88A]'
                    : 'bg-[#090614] border-[#541236]'
                }`}
              />
            ))}
          </div>

          {/* Dash Charge & Lydian Surge Chain */}
          <div className="flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap">
            <Zap
              size={12}
              className={
                hud.dashReady ? 'text-[#2CE88A]' : 'text-[#5B2A9D] opacity-60'
              }
            />
            <span
              className={
                hud.dashReady ? 'text-[#A8FFD2] font-bold' : 'text-[#A355F5]/60'
              }>
              {hud.dashReady ? 'GALE' : '...'}
            </span>
            {hud.surgeChain > 0 && (
              <span className="ml-1 px-1 rounded bg-[#5B2A9D] text-[#E0F7FF] font-bold">
                x{hud.surgeChain}
              </span>
            )}
          </div>

          {/* Lyra abilities (appear once unlocked, with miniature recharge meter) */}
          {hud.ward >= 0 && (
            <div
              className="relative overflow-hidden flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap"
              title="Starlight Ward (C)">
              <Shield
                size={12}
                className={hud.wardActive || hud.ward >= 1 ? 'text-[#E0F7FF]' : 'text-[#5B2A9D] opacity-60'}
              />
              <span className={`tabular-nums ${hud.wardActive ? 'text-[#E0F7FF] font-bold' : hud.ward >= 1 ? 'text-[#A8FFD2] font-bold' : 'text-[#A355F5]/60'}`}>
                {hud.wardActive ? 'WARD' : hud.ward >= 1 ? 'C' : `${Math.round(hud.ward * 100)}%`}
              </span>
              {hud.ward < 1 && (
                <span
                  className="absolute left-0 bottom-0 h-[2px] bg-[#A355F5]/85 transition-all duration-100"
                  style={{width: `${Math.round(hud.ward * 100)}%`}}
                />
              )}
            </div>
          )}
          {hud.blade >= 0 && (
            <div
              className="relative overflow-hidden flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap"
              title="Wind Blade Combo (X)">
              <Sparkles
                size={12}
                className={hud.blade >= 1 ? 'text-[#2CE88A]' : 'text-[#5B2A9D] opacity-60'}
              />
              <span className={hud.blade >= 1 ? 'text-[#A8FFD2] font-bold' : 'text-[#A355F5]/60'}>
                {hud.blade >= 1 ? 'X' : '...'}
              </span>
              {hud.blade < 1 && (
                <span
                  className="absolute left-0 bottom-0 h-[2px] bg-[#2CE88A]/85 transition-all duration-75"
                  style={{width: `${Math.round(hud.blade * 100)}%`}}
                />
              )}
            </div>
          )}
          {hud.heal >= 0 && (
            <div
              className="relative overflow-hidden flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap"
              title="Lyra's Heal (H)">
              <Heart
                size={12}
                className={hud.heal >= 1 ? 'text-[#2CE88A]' : 'text-[#5B2A9D] opacity-60'}
              />
              <span className={`tabular-nums ${hud.heal >= 1 ? 'text-[#A8FFD2] font-bold' : 'text-[#A355F5]/60'}`}>
                {hud.heal >= 1 ? 'H' : `${Math.round(hud.heal * 100)}%`}
              </span>
              {hud.heal < 1 && (
                <span
                  className="absolute left-0 bottom-0 h-[2px] bg-[#2CE88A]/85 transition-all duration-100"
                  style={{width: `${Math.round(hud.heal * 100)}%`}}
                />
              )}
            </div>
          )}
          {hud.light >= 0 && (
            <div
              className="relative overflow-hidden flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap"
              title="Lumen Sight (V)">
              <Sparkles
                size={12}
                className={hud.light >= 1 ? 'text-[#E0F7FF]' : 'text-[#5B2A9D] opacity-60'}
              />
              <span className={`tabular-nums ${hud.light >= 1 ? 'text-[#A8FFD2] font-bold' : 'text-[#A355F5]/60'}`}>
                {hud.light >= 1 ? 'V' : `${Math.round(hud.light * 100)}%`}
              </span>
              {hud.light < 1 && (
                <span
                  className="absolute left-0 bottom-0 h-[2px] bg-[#E0F7FF]/85 transition-all duration-100"
                  style={{width: `${Math.round(hud.light * 100)}%`}}
                />
              )}
            </div>
          )}

          {/* Stage Label */}
          <div className="flex items-center gap-1 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap">
            <span
              className="text-[#A355F5] font-bold tabular-nums"
              style={{fontFamily: THEME.displayFont}}>
              S{gameState.level}/{TOTAL_LEVELS}
            </span>
            <span className="max-[400px]:hidden text-[#E0F7FF]/85 truncate max-w-[130px]">
              {hud.stageName}
            </span>
          </div>

          {/* Score & Shards */}
          <div className="flex items-center gap-1.5 bg-[#1B1438] border border-[#39286E] rounded px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap tabular-nums">
            <span className="text-[#A8FFD2] font-bold">{gameState.score}</span>
            <span className="text-[#E0F7FF]/70 flex items-center gap-0.5">
              <Sparkles size={10} className="text-[#E0F7FF]" />
              {hud.shardsCollected}/{hud.totalShards}
            </span>
            <span className="max-[400px]:hidden text-[#A355F5] font-mono">
              {formatTime(hud.stageTime)}
            </span>
          </div>
        </div>

        {/* Top-Right Exclusively Reserved for Persistent Game Menu Button */}
        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            if (gameState.status === 'PLAYING') {
              setIsGameMenuOpen((prev) => !prev);
            } else {
              setIsHowToPlayOpen(true);
            }
          }}
          aria-label="Open Game Menu"
          className="shrink-0 ml-1 mr-0.5 flex items-center gap-1 bg-[#1B1438] hover:bg-[#5B2A9D] text-[#E0F7FF] border border-[#A355F5] rounded px-2.5 py-1 text-[10px] sm:text-xs font-bold transition-colors cursor-pointer"
          style={{fontFamily: THEME.displayFont}}>
          <Menu size={13} />
          <span>Menu</span>
        </button>
      </header>

      {/* Main Canvas Stage Container */}
      <div className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-[#090614]">
        {assetsReady && (
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              imageRendering: 'pixelated',
              cursor:
                gameState.status === 'PLAYING' &&
                activeDialogue === null &&
                !isGameMenuOpen &&
                !isHowToPlayOpen &&
                !touchUiVisible
                  ? 'none'
                  : 'default',
            }}
            className="block w-full h-full object-contain bg-[#090614]" data-game-canvas=""
          />
        )}

        {/* Crisp 1.8s Auto-Dismissing Stage Title Card Banner (non-blocking) */}
        {gameState.status === 'PLAYING' &&
          activeDialogue === null &&
          !isGameMenuOpen &&
          !isHowToPlayOpen &&
          stageBanner && (
            <div
              key={stageBanner.key}
              style={{animation: 'lzStageBanner 1.8s ease-out forwards'}}
              className="pointer-events-none absolute top-3 left-1/2 z-20 px-4 py-1.5 rounded-md bg-[#120C29]/92 border-2 border-[#2CE88A] text-[11px] sm:text-sm tracking-widest text-[#A8FFD2] shadow-[0_0_20px_rgba(44,232,138,0.35)] whitespace-nowrap">
              <span style={{fontFamily: THEME.displayFont}}>
                {stageBanner.text}
              </span>
            </div>
          )}

        {/* Bottom-Docked Pixel Dialogue Box (Stage Intros & Final Victory Closing Banter) */}
        {activeDialogue !== null &&
          (gameState.status === 'PLAYING' || gameState.status === 'VICTORY') && (
            <DialogueBox
              sequence={activeDialogue}
              onComplete={handleDialogueComplete}
              isPaused={isGameMenuOpen || isHowToPlayOpen}
            />
          )}
      </div>

      {/* Friendly "rotate your phone" hint (touch devices held upright while playing) */}
      {touchUiVisible &&
        isPortrait &&
        !rotateHintDismissed &&
        gameState.status === 'PLAYING' &&
        activeDialogue === null && (
          <div
            role="dialog"
            aria-label="Rotate your phone"
            data-playground-modal="true"
            className="absolute inset-x-3 top-16 z-40 flex flex-col items-center gap-2 rounded-xl border-2 border-[#A355F5] bg-[#120C29]/95 p-4 text-center shadow-[0_0_30px_rgba(0,0,0,0.8)]">
            <RotateCw size={28} className="text-[#2CE88A]" />
            <p className="text-sm font-bold text-[#A8FFD2]" style={{fontFamily: THEME.displayFont}}>
              TURN YOUR PHONE SIDEWAYS
            </p>
            <p className="text-xs text-[#E0F7FF]/85">
              Aeolian Slice looks and plays best in landscape, with much more room to see ahead.
            </p>
            <button
              type="button"
              onClick={() => setRotateHintDismissed(true)}
              className="min-h-[44px] px-4 rounded-lg bg-[#1B1438] border border-[#39286E] text-[#E0F7FF] text-xs font-bold cursor-pointer">
              Play upright anyway
            </button>
          </div>
        )}

      {/* Two-Thumb Touch Controls (Hidden During Title, Dialogue, Pause, Clear, Game Over & Victory) */}
      {touchUiVisible &&
        gameState.status === 'PLAYING' &&
        activeDialogue === null &&
        !isGameMenuOpen &&
        !isHowToPlayOpen && (
          <div
            className="absolute z-30 pointer-events-none"
            style={{
              top: 'env(safe-area-inset-top, 0px)',
              bottom: 'env(safe-area-inset-bottom, 0px)',
              left: 'env(safe-area-inset-left, 0px)',
              right: 'env(safe-area-inset-right, 0px)',
            }}>
            {/* Left Thumb: big Left/Right buttons (or the 8-way floating stick) */}
            {touchLayout === 'stick' ? (
              <FloatingStick
                touch={touchRef}
                radius={getConfig('stickRadiusPx')}
                axis="xy"
                className="left-8 w-[calc(50%-40px)] max-w-[200px] h-[45%] max-h-[190px] min-h-[120px]"
                style={{
                  bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))',
                }}
              />
            ) : (
              <div
                className="absolute left-3 flex items-end gap-3"
                style={{
                  bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
                  paddingLeft: 'env(safe-area-inset-left, 0px)',
                }}>
                <HoldButton
                  touch={touchRef}
                  name="left"
                  className="w-[clamp(56px,min(13vw,20vh),88px)] h-[clamp(56px,min(13vw,20vh),88px)] rounded-2xl border-2 border-[#A8FFD2]/70 bg-[#120C29]/50 text-[#E0F7FF] flex items-center justify-center shadow-lg !opacity-60">
                  <ChevronLeft size={40} />
                </HoldButton>
                <HoldButton
                  touch={touchRef}
                  name="right"
                  className="w-[clamp(56px,min(13vw,20vh),88px)] h-[clamp(56px,min(13vw,20vh),88px)] rounded-2xl border-2 border-[#A8FFD2]/70 bg-[#120C29]/50 text-[#E0F7FF] flex items-center justify-center shadow-lg !opacity-60">
                  <ChevronRight size={40} />
                </HoldButton>
              </div>
            )}

            {/* Right Thumb: Jump (hold to glide) + Dash + Pulse (attack) + Lyra's skills */}
            <div
              className="absolute right-3 flex flex-col items-end gap-2"
              style={{
                bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
                paddingRight: 'env(safe-area-inset-right, 0px)',
              }}>
              <div className="flex items-end justify-end gap-2">
                {hud.light >= 0 && (
                  <TapButton
                    touch={touchRef}
                    name="light"
                    className={`w-[clamp(44px,min(9vw,13vh),62px)] h-[clamp(44px,min(9vw,13vh),62px)] rounded-full border-2 flex flex-col items-center justify-center text-[9px] font-bold shadow-lg !opacity-60 ${
                      hud.light >= 1
                        ? 'border-[#E0F7FF] bg-[#5B2A9D]/70 text-[#E0F7FF]'
                        : 'border-[#39286E] bg-[#120C29]/60 text-[#E0F7FF]/50'
                    }`}>
                    <Sparkles size={15} />
                    <span>LIGHT</span>
                  </TapButton>
                )}
                {hud.blade >= 0 && (
                  <TapButton
                    touch={touchRef}
                    name="slice"
                    className={`w-[clamp(44px,min(9vw,13vh),62px)] h-[clamp(44px,min(9vw,13vh),62px)] rounded-full border-2 flex flex-col items-center justify-center text-[9px] font-bold shadow-lg !opacity-60 ${
                      hud.blade >= 1
                        ? 'border-[#2CE88A] bg-[#188054]/80 text-[#E8FFF2]'
                        : 'border-[#39286E] bg-[#120C29]/60 text-[#E0F7FF]/50'
                    }`}>
                    <Zap size={15} />
                    <span>SLICE</span>
                  </TapButton>
                )}
                {hud.heal >= 0 && (
                  <TapButton
                    touch={touchRef}
                    name="heal"
                    className={`w-[clamp(44px,min(9vw,13vh),62px)] h-[clamp(44px,min(9vw,13vh),62px)] rounded-full border-2 flex flex-col items-center justify-center text-[9px] font-bold shadow-lg !opacity-60 ${
                      hud.heal >= 1
                        ? 'border-[#A8FFD2] bg-[#188054]/70 text-[#E0F7FF]'
                        : 'border-[#39286E] bg-[#120C29]/60 text-[#E0F7FF]/50'
                    }`}>
                    <Heart size={15} />
                    <span>HEAL</span>
                  </TapButton>
                )}
                {hud.ward >= 0 && (
                  <TapButton
                    touch={touchRef}
                    name="ward"
                    className={`w-[clamp(44px,min(9vw,13vh),62px)] h-[clamp(44px,min(9vw,13vh),62px)] rounded-full border-2 flex flex-col items-center justify-center text-[9px] font-bold shadow-lg !opacity-60 ${
                      hud.wardActive
                        ? 'border-[#E0F7FF] bg-[#A355F5]/80 text-[#090614]'
                        : hud.ward >= 1
                          ? 'border-[#E0F7FF] bg-[#5B2A9D]/70 text-[#E0F7FF]'
                          : 'border-[#39286E] bg-[#120C29]/60 text-[#E0F7FF]/50'
                    }`}>
                    <Shield size={15} />
                    <span>WARD</span>
                  </TapButton>
                )}
                <TapButton
                  touch={touchRef}
                  name="anchor"
                  className={`w-[clamp(44px,min(9vw,13vh),62px)] h-[clamp(44px,min(9vw,13vh),62px)] rounded-full border-2 flex flex-col items-center justify-center text-[9px] font-bold shadow-lg !opacity-60 ${
                    hud.anchored
                      ? 'border-[#E0F7FF] bg-[#A355F5]/85 text-[#090614]'
                      : 'border-[#A355F5] bg-[#1A103C]/70 text-[#E0F7FF]'
                  }`}>
                  <Anchor size={15} />
                  <span>ANCHOR</span>
                </TapButton>
              </div>
              <div className="flex items-end justify-end gap-2.5">
                <TapButton
                  touch={touchRef}
                  name="pulse"
                  className="w-[clamp(54px,min(12vw,16vh),80px)] h-[clamp(54px,min(12vw,16vh),80px)] rounded-full border-2 border-[#A355F5] bg-[#5B2A9D]/60 text-[#E0F7FF] flex flex-col items-center justify-center text-[10px] font-bold shadow-lg !opacity-60">
                  <Sparkles size={18} />
                  <span>PULSE</span>
                </TapButton>
                <TapButton
                  touch={touchRef}
                  name="dash"
                  className={`w-[clamp(54px,min(12vw,16vh),80px)] h-[clamp(54px,min(12vw,16vh),80px)] rounded-full border-2 flex flex-col items-center justify-center text-[10px] font-bold shadow-lg !opacity-60 ${
                    hud.dashReady
                      ? 'border-[#A8FFD2] bg-[#188054]/70 text-[#E0F7FF]'
                      : 'border-[#39286E] bg-[#120C29]/60 text-[#E0F7FF]/60'
                  }`}>
                  <Zap size={18} />
                  <span>DASH</span>
                </TapButton>
                <HoldButton
                  touch={touchRef}
                  name="jump"
                  className="w-[clamp(64px,min(15vw,21vh),104px)] h-[clamp(64px,min(15vw,21vh),104px)] rounded-full border-2 border-[#A8FFD2] bg-[#2CE88A]/65 text-[#061A15] flex flex-col items-center justify-center text-xs font-extrabold shadow-lg !opacity-70">
                  <Activity size={22} />
                  <span>JUMP</span>
                </HoldButton>
              </div>
            </div>
          </div>
        )}

      {/* =====================================================================
          DEDICATED OPENING TITLE SCREEN (Full-Bleed Pixel Art + Stage Select)
          ===================================================================== */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <TitleScreen
          bestScore={bestScore}
          bestChain={bestChain}
          stageRecords={stageRecords}
          slots={slotSummaries(TOTAL_LEVELS)}
          activeSlot={activeSlot}
          slotsTick={slotsTick}
          onChooseSlot={chooseSlot}
          onDeleteSlot={eraseSlot}
          isMusicMuted={isMusicMuted}
          isSfxMuted={isSfxMuted}
          onToggleMusic={() => setIsMusicMuted((prev) => !prev)}
          onToggleSfx={() => {
            const nextMuted = gameAudio.toggleMute();
            setIsSfxMuted(nextMuted);
            if (!nextMuted) gameAudio.playCrispClick();
          }}
          musicVolume={musicVolume}
          onMusicVolume={setMusicVolume}
          hasSave={hasProgress(saveData)}
          maxStage={saveData?.maxStage ?? 1}
          continueStage={saveData?.currentStage ?? 1}
          onNewGame={startNewGame}
          onContinue={continueGame}
          onSelectStage={selectStage}
          onOpenControls={() => setIsHowToPlayOpen(true)}
          isSubModalOpen={isHowToPlayOpen}
        />
      )}

      {/* =====================================================================
          GAME MENU OVERLAY (Pause, SFX, Music, Assist, Retry, How to Play, Quit)
          ===================================================================== */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#120C29] border-2 border-[#A355F5] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_40px_rgba(91,42,157,0.5)]">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-[#A8FFD2] text-center"
              style={{fontFamily: THEME.displayFont}}>
              GAME MENU
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              ref={resumeBtnRef}
              type="button"
              autoFocus
              data-pad-back=""
              onClick={() => {
                gameAudio.playConfirmSelect();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              style={{fontFamily: THEME.displayFont}}>
              <Play size={18} />
              <span>RESUME</span>
            </button>

            {/* ALL Secondary Controls in compact 2-col grid (<= 4 total button rows) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                    {playDialogue: false},
                  );
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                <RotateCw size={15} />
                <span>Try Level Again</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  returnToTitleScreen();
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#541236] text-[#E0F7FF] border border-[#541236] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                <X size={15} />
                <span>Quit to Menu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  setIsSfxMuted(nextMuted);
                  if (!nextMuted) gameAudio.playCrispClick();
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                {isSfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>SFX: {isSfxMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMusicMuted((prev) => !prev);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                {isMusicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => !prev);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-lg border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  assistOn
                    ? 'bg-[#188054] border-[#2CE88A] text-[#E0F7FF]'
                    : 'bg-[#1B1438] hover:bg-[#39286E] border-[#39286E] text-[#E0F7FF]'
                }`}>
                <Shield size={15} />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#5B2A9D] text-[#E0F7FF] border border-[#A355F5] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                <HelpCircle size={15} />
                <span>How to Play</span>
              </button>

              {touchUiVisible && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setTouchLayout((prev) => (prev === 'buttons' ? 'stick' : 'buttons'));
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer">
                  <span>Touch: {touchLayout === 'buttons' ? 'Buttons' : 'Stick'}</span>
                </button>
              )}

              <FullscreenButton className="col-span-2" />

              <label className="col-span-2 flex items-center gap-2 px-1 text-xs text-[#E0F7FF]/80">
                <Volume2 size={14} className="text-[#A8FFD2] shrink-0" />
                <span className="shrink-0">Music volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  aria-label="Music volume"
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="w-full accent-[#2CE88A]"
                />
              </label>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          HOW TO PLAY OVERLAY (zIndex 60 — Heavily Dims Underlying Menu)
          ===================================================================== */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#090614] border-2 border-[#2CE88A] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_48px_rgba(0,0,0,0.95)]">
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-bold text-[#A8FFD2] text-center"
              style={{fontFamily: THEME.displayFont}}>
              HOW TO PLAY
            </h2>

            <div className="w-full space-y-2 text-xs sm:text-sm text-[#E0F7FF]/95">
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2.5">
                <div className="font-bold text-[#2CE88A] mb-0.5">
                  Zephyrus — Wind Traversal
                </div>
                <p className="text-xs text-[#E0F7FF]/85">
                  Move with A/D or Arrows (or the on-screen arrows / stick). Hold Space/W (or Jump) for variable height &amp; Updraft Glide. Press Shift/K (or Dash) for an 8-way Gale Dash.
                </p>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2.5">
                <div className="font-bold text-[#A355F5] mb-0.5">
                  Lyra — Harmonic Pulse &amp; Anchor
                </div>
                <p className="text-xs text-[#E0F7FF]/85">
                  Left-click or tap the playfield (or press J/E, or the PULSE button) to emit a Harmonic Pulse that solidifies ghost bridges (3.5s) and tunes Frequency Crystals (4.2s). Right-click or tap Anchor (or Q) to pin Lyra for 5.5s.
                </p>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2.5">
                <div className="font-bold text-[#A8FFD2] mb-0.5">
                  Lyra&apos;s New Skills (unlocked as you go)
                </div>
                <p className="text-xs text-[#E0F7FF]/85">
                  Stage 4: Starlight Ward (C, or WARD) blocks one hit. Stage 5: crumbling stones fall soon after you land, so keep moving. Stage 6: Lumen Sight (V, or LIGHT) reveals hidden stones for a few seconds. Stage 8: Lyra&apos;s Heal (H, or HEAL, or a controller trigger) restores one heart; it recharges slowly and is not spent if your hearts are full. Stage 9 adds moving platforms that carry you. Stage 10 adds gusts that pulse on and off (the air shimmers just before they start). Stage 11: the Crown Warden. Dodge its pink pillar warnings, then surge through a tuned crystal into its glowing core. After the Warden, Zephyrus gets the Wind Blade (X, or SLICE, or the right trigger): tap up to three times for an alternating 3-hit combo whose 3rd slash launches a traveling Wind Wave! The blade cuts sentinels, shatters crystal walls, and snips hanging vines.
                </p>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2.5">
                <div className="font-bold text-[#E0F7FF] mb-0.5">
                  Aeolian Surge Combos
                </div>
                <p className="text-xs text-[#E0F7FF]/85">
                  Gale Dash through an active Harmonic Pulse or Tuned Crystal to trigger a brief aim-freeze, steer your exit angle, launch at super-speed, and instantly refresh your air dash!
                </p>
              </div>
            </div>

            <div className="w-full bg-[#1B1438] border border-[#39286E] rounded-lg p-2.5 flex flex-col items-center gap-1">
              <div className="font-bold text-[#E0F7FF] text-xs sm:text-sm self-start">
                Controller (Backbone or any standard gamepad)
              </div>
              <ControllerDiagram />
              <p className="text-[10px] sm:text-xs text-[#E0F7FF]/80 text-center">
                In menus: D-pad moves, A selects, B goes back. Start pauses. Plugging in a controller hides the touch buttons; touch the screen to bring them back.
              </p>
            </div>

            <button
              ref={closeHtpBtnRef}
              type="button"
              autoFocus
              data-pad-back=""
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
              style={{fontFamily: THEME.displayFont}}>
              <X size={18} />
              <span>BACK</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          STAGE CLEAR OVERLAY (Stages 1 & 2 — with Resonance Rank Badge)
          ===================================================================== */}
      {gameState.status === 'LEVEL_COMPLETE' && (
        <MenuOverlay tone="victory" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#120C29] border-2 border-[#2CE88A] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_40px_rgba(44,232,138,0.4)]">
            <div className="flex items-center gap-2.5">
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-[#A8FFD2] text-center"
                style={{fontFamily: THEME.displayFont}}>
                SHRINE REACHED
              </h2>
              {lastClearSummary && (
                <span
                  className={`px-2.5 py-1 rounded-md border-2 text-lg sm:text-xl font-bold leading-none ${getRankBadgeClasses(
                    lastClearSummary.rank,
                  )}`}
                  style={{fontFamily: THEME.displayFont}}
                  aria-label={`Resonance Rank ${lastClearSummary.rank}`}>
                  {lastClearSummary.rank}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/85 text-center tabular-nums">
              STAGE {String(gameState.level).padStart(2, '0')}: {hud.stageName} cleared in{' '}
              {formatTime(lastClearSummary?.clearTime ?? hud.stageTime)}
              {lastClearSummary ? ` (Par ${formatTime(lastClearSummary.parTime)})` : ''}!
            </p>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                ref={stageClearBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  advanceToNextStage();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                <Play size={18} />
                <span>NEXT STAGE</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                    {playDialogue: false},
                  );
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer">
                <RotateCw size={16} />
                <span>REPLAY STAGE</span>
              </button>
            </div>

            <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-4 gap-1.5 text-xs tabular-nums">
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Resonance</div>
                <div
                  className="font-bold text-[#2CE88A]"
                  style={{fontFamily: THEME.displayFont}}>
                  {lastClearSummary?.rank ?? 'B'}{' '}
                  {lastClearSummary ? `(${lastClearSummary.scorePct}%)` : ''}
                </div>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Score</div>
                <div className="font-bold text-[#A8FFD2]">{gameState.score}</div>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Shards</div>
                <div className="font-bold text-[#E0F7FF]">
                  {lastClearSummary?.shardsCollected ?? hud.shardsCollected}/
                  {lastClearSummary?.totalShards ?? hud.totalShards}
                </div>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Chain</div>
                <div className="font-bold text-[#A355F5]">
                  x{lastClearSummary?.maxChain ?? hud.maxChain}
                </div>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          GAME OVER OVERLAY
          ===================================================================== */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#120C29] border-2 border-[#FF4F93] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_40px_rgba(255,79,147,0.4)]">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-[#FF4F93] text-center"
              style={{fontFamily: THEME.displayFont}}>
              WIND FADE
            </h2>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/85 text-center">
              Final Score: <span className="font-bold text-[#A8FFD2]">{gameState.score}</span> &bull; Max Chain: <span className="font-bold text-[#A355F5]">x{hud.maxChain}</span>
            </p>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                ref={retryBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  initGame(false);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                <RotateCw size={18} />
                <span>TRY AGAIN</span>
              </button>

              <button
                type="button"
                data-pad-back=""
                onClick={() => {
                  gameAudio.playCrispClick();
                  returnToTitleScreen();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer">
                <X size={16} />
                <span>TITLE SCREEN</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          FINAL VICTORY OVERLAY (Appears After Closing Victory Dialogue)
          ===================================================================== */}
      {gameState.status === 'VICTORY' && activeDialogue === null && (
        <MenuOverlay tone="victory" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#120C29] border-2 border-[#2CE88A] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_48px_rgba(44,232,138,0.5)]">
            <div className="[@media(max-height:450px)]:hidden flex items-center gap-1.5 text-[#2CE88A]">
              <Trophy size={24} />
              <span className="text-xs font-bold tracking-widest uppercase">
                {gameState.level >= 12 ? 'Blade Trial complete \u00b7 Chapter 2 is coming' : 'Chapter 1 complete \u00b7 The Intro Arc'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-[#A8FFD2] text-center"
                style={{fontFamily: THEME.displayFont}}>
                {gameState.level >= 12 ? 'THE BLADE SINGS' : 'THE CROWN SINGS'}
              </h2>
              {lastClearSummary && (
                <span
                  className={`px-2.5 py-1 rounded-md border-2 text-lg sm:text-xl font-bold leading-none ${getRankBadgeClasses(
                    lastClearSummary.rank,
                  )}`}
                  style={{fontFamily: THEME.displayFont}}
                  aria-label={`Stage 3 Resonance Rank ${lastClearSummary.rank}`}>
                  {lastClearSummary.rank}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/90 text-center">
              {gameState.level >= 12
                ? 'You have the Wind Blade now. Chapter 2, the real adventure, is coming: a connected world, combo strikes and more of Lyra\'s powers. Your save keeps every stage open to replay.'
                : 'You have learned to fly, drift and ride the gusts, heal, and stand up to the Warden. The real adventure is only starting: the astral currents are calling, and something is waking in Zephyrus\'s hands. Your save keeps every stage open to replay.'}
            </p>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/90 text-center">
              Score: <span className="font-bold text-[#2CE88A]">{gameState.score}</span> &bull; Best: <span className="font-bold text-[#E0F7FF]">{Math.max(bestScore, gameState.score)}</span>
            </p>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                ref={victoryBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  if (gameState.level < 12) startRun(12, gameState.score, {playDialogue: true});
                  else resetGame();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                <RotateCw size={18} />
                <span>{gameState.level < 12 ? 'TRY THE WIND BLADE' : 'REPLAY FROM STAGE 1'}</span>
              </button>

              <button
                type="button"
                data-pad-back=""
                onClick={() => {
                  gameAudio.playCrispClick();
                  returnToTitleScreen();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer">
                <X size={16} />
                <span>TITLE SCREEN</span>
              </button>
            </div>

            <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-3 gap-2 text-xs">
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Time</div>
                <div className="font-bold text-[#A8FFD2]">
                  {formatTime(lastClearSummary?.clearTime ?? hud.stageTime)}
                </div>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Shards</div>
                <div className="font-bold text-[#E0F7FF]">
                  {lastClearSummary?.shardsCollected ?? hud.shardsCollected}/
                  {lastClearSummary?.totalShards ?? hud.totalShards}
                </div>
              </div>
              <div className="bg-[#1B1438] border border-[#39286E] rounded-lg p-2 text-center">
                <div className="text-[10px] text-[#E0F7FF]/60">Max Chain</div>
                <div className="font-bold text-[#A355F5]">
                  x{lastClearSummary?.maxChain ?? hud.maxChain}
                </div>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
