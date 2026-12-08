import {SpriteConfig} from './utils/helper';

/**
 * Locked GDD Palette & Thematic Art Direction for Lyra & Zephyrus.
 */
export const THEME = {
  // Environment
  deepVoid: '#090614',
  midBg: '#120C29',
  tileFill: '#1B1438',
  tileEdge: '#39286E',
  tileHighlight: '#553E99',

  // Zephyrus (Wind Spirit)
  zephyrusInk: '#061A15',
  zephyrusDark: '#0B3B2B',
  zephyrusJade: '#188054',
  zephyrusEmerald: '#2CE88A',
  zephyrusHighlight: '#A8FFD2',

  // Lyra & Harmonic Resonance
  lyraIndigo: '#1A103C',
  lyraViolet: '#5B2A9D',
  lyraPurple: '#A355F5',
  starlightCyan: '#E0F7FF',

  // Void Hazards
  hazardDark: '#541236',
  hazardBright: '#FF4F93',

  // Typography & UI Tokens
  displayFont: "'Silkscreen', 'Courier New', monospace",
  bodyFont: "'Space Grotesk', system-ui, sans-serif",
  borderRadius: '10px',
  borderWidth: '2px',
} as const;

/**
 * Procedural Lydian scale frequencies (C Lydian: C, D, E, F#, G, A, B)
 * stepped upward on consecutive Aeolian Surges.
 */
export const LYDIAN_SCALE_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  392.0, // G4
  440.0, // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  783.99, // G5
] as const;

/**
 * Configuration for Lyra & Zephyrus.
 */
export const CONFIG = {
  // Preserved template key
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // GAME
  title: {
    value: 'Lyra & Zephyrus',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 480,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 270,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // SYSTEM
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // THEME
  backgroundColor: {
    value: '#090614',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#2CE88A',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Silkscreen', monospace",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // AUDIO
  defaultMusicVolume: {
    value: 0.22,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.6,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // RULES
  startingLives: {
    value: 3,
    type: 'number',
    label: 'Wind Hearts',
    group: 'Rules',
  },
  invulnDuration: {
    value: 1.0,
    type: 'number',
    label: 'Invulnerability Seconds',
    group: 'Rules',
  },
  shardScore: {
    value: 100,
    type: 'number',
    label: 'Starlight Shard Points',
    group: 'Rules',
  },
  surgeScore: {
    value: 150,
    type: 'number',
    label: 'Aeolian Surge Points',
    group: 'Rules',
  },
  crystalTuneScore: {
    value: 50,
    type: 'number',
    label: 'Crystal Tune Points',
    group: 'Rules',
  },
  stageClearBonus: {
    value: 500,
    type: 'number',
    label: 'Stage Clear Bonus',
    group: 'Rules',
  },

  // PHYSICS (Platformer tuning in 480x270 virtual space, px/s)
  playerHitboxWidth: {
    value: 14,
    type: 'number',
    label: 'Player Hitbox Width',
    group: 'Physics',
  },
  playerHitboxHeight: {
    value: 44,
    type: 'number',
    label: 'Player Hitbox Height',
    group: 'Physics',
  },
  maxRunSpeed: {
    value: 138,
    type: 'number',
    label: 'Max Run Speed',
    group: 'Physics',
  },
  groundAccel: {
    value: 1350,
    type: 'number',
    label: 'Ground Acceleration',
    group: 'Physics',
  },
  groundDecel: {
    value: 1550,
    type: 'number',
    label: 'Ground Friction',
    group: 'Physics',
  },
  skidDecel: {
    value: 2300,
    type: 'number',
    label: 'Ground Skid Decel',
    group: 'Physics',
  },
  airAccel: {
    value: 920,
    type: 'number',
    label: 'Air Acceleration',
    group: 'Physics',
  },
  airDecel: {
    value: 320,
    type: 'number',
    label: 'Air Drag',
    group: 'Physics',
  },
  jumpSpeed: {
    value: 262,
    type: 'number',
    label: 'Jump Strength',
    group: 'Physics',
  },
  gravityRising: {
    value: 640,
    type: 'number',
    label: 'Rising Gravity',
    group: 'Physics',
  },
  gravityFalling: {
    value: 920,
    type: 'number',
    label: 'Falling Gravity',
    group: 'Physics',
  },
  gravityApex: {
    value: 340,
    type: 'number',
    label: 'Apex Hang Gravity',
    group: 'Physics',
  },
  apexThreshold: {
    value: 38,
    type: 'number',
    label: 'Apex Velocity Threshold',
    group: 'Physics',
  },
  jumpCutMultiplier: {
    value: 2.4,
    type: 'number',
    label: 'Jump Cut Gravity Scale',
    group: 'Physics',
  },
  glideMaxFallSpeed: {
    value: 62,
    type: 'number',
    label: 'Updraft Glide Fall Cap',
    group: 'Physics',
  },
  maxFallSpeed: {
    value: 310,
    type: 'number',
    label: 'Terminal Fall Speed',
    group: 'Physics',
  },
  coyoteTime: {
    value: 0.1,
    type: 'number',
    label: 'Coyote Time (s)',
    group: 'Physics',
  },
  jumpBufferTime: {
    value: 0.12,
    type: 'number',
    label: 'Jump Buffer (s)',
    group: 'Physics',
  },
  dashBufferTime: {
    value: 0.12,
    type: 'number',
    label: 'Dash Buffer (s)',
    group: 'Physics',
  },
  cornerCorrectionPx: {
    value: 6,
    type: 'number',
    label: 'Ledge Corner Nudge',
    group: 'Physics',
  },

  // ABILITIES (Gale Dash, Aeolian Surge, Lyra Pulse & Anchor)
  dashSpeed: {
    value: 290,
    type: 'number',
    label: 'Gale Dash Speed',
    group: 'Abilities',
  },
  dashDuration: {
    value: 0.16,
    type: 'number',
    label: 'Gale Dash Duration (s)',
    group: 'Abilities',
  },
  dashCooldown: {
    value: 0.14,
    type: 'number',
    label: 'Gale Dash Cooldown (s)',
    group: 'Abilities',
  },
  surgeSpeed: {
    value: 345,
    type: 'number',
    label: 'Aeolian Surge Speed',
    group: 'Abilities',
  },
  surgeDuration: {
    value: 0.22,
    type: 'number',
    label: 'Aeolian Surge Duration (s)',
    group: 'Abilities',
  },
  surgeHitStopFrames: {
    value: 3,
    type: 'number',
    label: 'Surge Hit-Stop Frames',
    group: 'Abilities',
  },
  pulseDuration: {
    value: 0.48,
    type: 'number',
    label: 'Harmonic Pulse Duration (s)',
    group: 'Abilities',
  },
  pulseMaxRadius: {
    value: 74,
    type: 'number',
    label: 'Harmonic Pulse Radius',
    group: 'Abilities',
  },
  pulseCooldown: {
    value: 0.2,
    type: 'number',
    label: 'Harmonic Pulse Cooldown (s)',
    group: 'Abilities',
  },
  ghostSolidDuration: {
    value: 3.5,
    type: 'number',
    label: 'Ghost Bridge Duration (s)',
    group: 'Abilities',
  },
  crystalTuneDuration: {
    value: 4.2,
    type: 'number',
    label: 'Crystal Tune Duration (s)',
    group: 'Abilities',
  },
  anchorDuration: {
    value: 5.5,
    type: 'number',
    label: 'Constellation Anchor (s)',
    group: 'Abilities',
  },

  // CONTROLS (Touch analog shaping — not exposed in playground_config.json)
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.55,
    type: 'number',
    label: 'Touch Stick Expo',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 18,
    type: 'number',
    label: 'Horizontal Input Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 24,
    type: 'number',
    label: 'Horizontal Return Rate',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 56,
    type: 'number',
    label: 'Floating Stick Radius',
    group: 'CONTROLS',
  },
  autoAccelerateOnTouch: {
    value: false,
    type: 'boolean',
    label: 'Auto Accelerate On Touch',
    group: 'CONTROLS',
  },
  aimAssistDegrees: {
    value: 14,
    type: 'number',
    label: 'Touch Surge Aim Assist Deg',
    group: 'CONTROLS',
  },

  // ASSETS (Derived strictly from read_assets_metadata original resolutions)
  // zephyrus_* spritesheets: single frame 512x512 (aspect ratio 1.0)
  assetZephyrusAspectRatio: {
    value: 1.0,
    type: 'number',
    label: 'Zephyrus Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetZephyrusWidth: {
    value: 54,
    type: 'number',
    label: 'Zephyrus Draw Width',
    group: 'ASSETS',
  },
  assetZephyrusHeight: {
    value: 54,
    type: 'number',
    label: 'Zephyrus Draw Height',
    group: 'ASSETS',
  },

  // lyra_companion.png: 465x435 (aspect ratio 1.069)
  assetLyraAspectRatio: {
    value: 465 / 435,
    type: 'number',
    label: 'Lyra Aspect Ratio',
    group: 'ASSETS',
  },
  assetLyraWidth: {
    value: 24,
    type: 'number',
    label: 'Lyra Draw Width',
    group: 'ASSETS',
  },
  assetLyraHeight: {
    value: Math.round(24 / (465 / 435)),
    type: 'number',
    label: 'Lyra Draw Height',
    group: 'ASSETS',
  },

  // astral_portal.png: 362x691 (aspect ratio 0.5239)
  assetPortalAspectRatio: {
    value: 362 / 691,
    type: 'number',
    label: 'Astral Portal Aspect Ratio',
    group: 'ASSETS',
  },
  assetPortalWidth: {
    value: Math.round(64 * (362 / 691)),
    type: 'number',
    label: 'Astral Portal Draw Width',
    group: 'ASSETS',
  },
  assetPortalHeight: {
    value: 64,
    type: 'number',
    label: 'Astral Portal Draw Height',
    group: 'ASSETS',
  },

  // astral_ruins_bg.png: 1376x768 (aspect ratio 1.7917)
  assetBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Astral Ruins BG Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgWidth: {
    value: Math.round(270 * (1376 / 768)),
    type: 'number',
    label: 'Astral Ruins BG Draw Width',
    group: 'ASSETS',
  },
  assetBgHeight: {
    value: 270,
    type: 'number',
    label: 'Astral Ruins BG Draw Height',
    group: 'ASSETS',
  },

  // void_spikes.png: 700x454 (aspect ratio 1.5419)
  assetSpikesAspectRatio: {
    value: 700 / 454,
    type: 'number',
    label: 'Void Spikes Aspect Ratio',
    group: 'ASSETS',
  },
  assetSpikesWidth: {
    value: Math.round(16 * (700 / 454)),
    type: 'number',
    label: 'Void Spikes Cluster Width',
    group: 'ASSETS',
  },
  assetSpikesHeight: {
    value: 16,
    type: 'number',
    label: 'Void Spikes Cluster Height',
    group: 'ASSETS',
  },

  // void_sentinel.png: 649x507 (aspect ratio 1.2801)
  assetSentinelAspectRatio: {
    value: 649 / 507,
    type: 'number',
    label: 'Void Sentinel Aspect Ratio',
    group: 'ASSETS',
  },
  assetSentinelWidth: {
    value: Math.round(20 * (649 / 507)),
    type: 'number',
    label: 'Void Sentinel Draw Width',
    group: 'ASSETS',
  },
  assetSentinelHeight: {
    value: 20,
    type: 'number',
    label: 'Void Sentinel Draw Height',
    group: 'ASSETS',
  },

  // starlight_shard.png: 493x417 (aspect ratio 1.1823)
  assetShardAspectRatio: {
    value: 493 / 417,
    type: 'number',
    label: 'Starlight Shard Aspect Ratio',
    group: 'ASSETS',
  },
  assetShardWidth: {
    value: Math.round(14 * (493 / 417)),
    type: 'number',
    label: 'Starlight Shard Draw Width',
    group: 'ASSETS',
  },
  assetShardHeight: {
    value: 14,
    type: 'number',
    label: 'Starlight Shard Draw Height',
    group: 'ASSETS',
  },

  // harmonic_crystal.png: 292x620 (aspect ratio 0.4710)
  assetCrystalAspectRatio: {
    value: 292 / 620,
    type: 'number',
    label: 'Harmonic Crystal Aspect Ratio',
    group: 'ASSETS',
  },
  assetCrystalWidth: {
    value: Math.round(34 * (292 / 620)),
    type: 'number',
    label: 'Harmonic Crystal Draw Width',
    group: 'ASSETS',
  },
  assetCrystalHeight: {
    value: 34,
    type: 'number',
    label: 'Harmonic Crystal Draw Height',
    group: 'ASSETS',
  },

  // title_sanctuary_bg.png: 1376x768 (aspect ratio 1.7917)
  assetTitleBgAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Title Sanctuary BG Aspect Ratio',
    group: 'ASSETS',
  },

  // portrait_zephyrus.png: 680x711 (aspect ratio 0.9564)
  assetPortraitZephyrusAspectRatio: {
    value: 680 / 711,
    type: 'number',
    label: 'Zephyrus Portrait Aspect Ratio',
    group: 'ASSETS',
  },

  // portrait_lyra.png: 562x581 (aspect ratio 0.9673)
  assetPortraitLyraAspectRatio: {
    value: 562 / 581,
    type: 'number',
    label: 'Lyra Portrait Aspect Ratio',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code.
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

export const MUSIC_TRACKS = {
  title: 'assets/audio/bgm_title_nocturne.mp3',
  stage1: 'assets/audio/bgm_astral_wind.mp3',
  stageAscent: 'assets/audio/bgm_spire_ascent.mp3',
  victory: 'assets/audio/bgm_resonance_victory.mp3',
} as const;

export const STORAGE_KEYS = {
  bestScore: 'lyra_zephyrus_best_score_v1',
  maxChain: 'lyra_zephyrus_max_chain_v1',
  bestTimes: 'lyra_zephyrus_best_times_v1',
  stageRecords: 'lyra_zephyrus_stage_records_v1',
} as const;
