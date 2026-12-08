import {autoDecor, type DecorDef} from './decor';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  harmonic?: boolean;
  /** Crumbles ~0.5s after you stand on it, then returns after a few seconds. */
  crumble?: boolean;
  /** A crystal wall that Zephyrus's wind blade can shatter (v0.4.0). */
  breakable?: boolean;
  /** Invisible until Lyra's Lumen Sight is cast; then solid for a few seconds. */
  hidden?: boolean;
  /**
   * Moving platform. It glides from where it is placed (x, y) to (x + dx, y + dy)
   * and back, slowing down at both ends so it is easy to hop on and off.
   * `period` = seconds for one full round trip; `phase` (0..1) shifts the start.
   */
  move?: {dx: number; dy: number; period: number; phase?: number};
}

export interface WindTunnelDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  /**
   * Pulsing gust. The wind only blows for `on` seconds out of every `period`
   * seconds (shifted by `phase`, in seconds). A shimmer warns you just before it starts.
   */
  pulse?: {period: number; on: number; phase?: number};
}

export interface FrequencyCrystalDef {
  id: string;
  x: number;
  y: number;
}

export interface HazardDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CheckpointDef {
  id: string;
  x: number;
  y: number;
}

export interface ShardDef {
  id: string;
  x: number;
  y: number;
}

export interface SentinelDef {
  id: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  bobAmp?: number;
}

export interface GoalDef {
  x: number;
  y: number;
}

/** The Crown Warden (boss) setup for a stage. */
export interface BossDef {
  /** Where the boss starts and how high it flies. */
  x: number;
  y: number;
  /** HP: each Aeolian Surge that connects takes 1. */
  hp: number;
  /** Where it floats (centre x) when it is "open" (hittable) on the left / right side. */
  openLeftX: number;
  openRightX: number;
  /** Pillar strikes only fall inside this x range (keeps the towers safe). */
  pillarMinX: number;
  pillarMaxX: number;
  /** y of the arena floor the pillars strike down to. */
  floorY: number;
}

export interface LevelData {
  index: number;
  code: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  spawn: {x: number; y: number};
  platforms: PlatformDef[];
  windTunnels: WindTunnelDef[];
  crystals: FrequencyCrystalDef[];
  hazards: HazardDef[];
  checkpoints: CheckpointDef[];
  shards: ShardDef[];
  sentinels: SentinelDef[];
  goal: GoalDef;
  boss?: BossDef;
  /** Scenery props (hand-placed ones; auto-dressing adds more at load time). */
  decor?: DecorDef[];
}

export const LEVELS: LevelData[] = [
  // ===========================================================================
  // STAGE 1: ROOM 01 — THE WHISPERING SPIRE (1040x300)
  // Vertical slice: Starting terrace -> wide ravine requiring Lyra's harmonic
  // ghost bridges over void thorns -> wind shaft pillar -> rising emerald wind
  // tunnel (vy: -360) -> upper shelf -> harmonic safety step -> mid-spire
  // checkpoint island -> dual Frequency Crystal Aeolian Surge chain across
  // wide void-thorn chasm -> far harmonic perch -> Goal Shrine summit terrace.
  // ===========================================================================
  {
    index: 1,
    code: 'ROOM 01',
    name: 'The Whispering Spire',
    subtitle: 'Pulse ghost bridges & surge through tuned crystals',
    width: 1040,
    height: 300,
    spawn: {x: 36, y: 174},
    platforms: [
      // Starting terrace
      {id: 's1_start', x: 0, y: 218, w: 110, h: 82},
      // Stone bed beneath wide spike ravine 1 (270px wide — impossible without Lyra)
      {id: 's1_pit1_bed', x: 110, y: 274, w: 270, h: 26},
      // Harmonic ghost bridge steps across the first ravine
      {id: 's1_ghost1', x: 138, y: 214, w: 88, h: 12, harmonic: true},
      {id: 's1_ghost1b', x: 260, y: 210, w: 90, h: 12, harmonic: true},
      // Wind shaft pillar island
      {id: 's1_pillar', x: 380, y: 208, w: 82, h: 92},
      // Safe floor beneath rising wind tunnel
      {id: 's1_tunnel_floor', x: 462, y: 258, w: 54, h: 42},
      // Upper shelf (lowered 126 -> 168: reachable via hop or wind tunnel)
      {id: 's1_upper', x: 516, y: 168, w: 94, h: 16},
      // Decorative lower ruin support
      {id: 's1_lower_stone', x: 516, y: 258, w: 170, h: 42},
      // Harmonic safety step
      {id: 's1_ghost2', x: 620, y: 146, w: 56, h: 12, harmonic: true},
      // Mid-spire Constellation Checkpoint island
      {id: 's1_mid', x: 686, y: 164, w: 84, h: 136},
      // Wide void-thorn chasm floor
      {id: 's1_chasm_bed', x: 770, y: 274, w: 194, h: 26},
      // Mid-chasm harmonic recovery perch
      {id: 's1_ghost3', x: 810, y: 176, w: 58, h: 12, harmonic: true},
      // Far harmonic perch before summit
      {id: 's1_ghost4', x: 894, y: 152, w: 58, h: 12, harmonic: true},
      // Goal Shrine summit terrace
      {id: 's1_goal', x: 962, y: 136, w: 78, h: 164},
    ],
    windTunnels: [
      {id: 's1_wt1', x: 466, y: 74, w: 46, h: 184, vx: 0, vy: -360},
    ],
    crystals: [
      {id: 's1_c1', x: 808, y: 144},
      {id: 's1_c2', x: 882, y: 124},
    ],
    hazards: [
      {id: 's1_sp1', x: 112, y: 258, w: 266, h: 16},
      {id: 's1_sp2', x: 524, y: 242, w: 154, h: 16},
      {id: 's1_sp3', x: 774, y: 258, w: 184, h: 16},
    ],
    checkpoints: [{id: 's1_cp1', x: 726, y: 164}],
    shards: [
      {id: 's1_sh1', x: 243, y: 184},
      {id: 's1_sh2', x: 489, y: 158},
      {id: 's1_sh3', x: 489, y: 108},
      {id: 's1_sh4', x: 648, y: 120},
      {id: 's1_sh5', x: 846, y: 112},
      {id: 's1_sh6', x: 923, y: 124},
    ],
    sentinels: [],
    goal: {x: 1002, y: 136},
  },

  // ===========================================================================
  // STAGE 2: ROOM 02 — GALE ATRIUM (1080x320)
  // Alternating horizontal/vertical Wind Tunnels, Constellation Anchor harmonic
  // stepping vault, patrolling Void Sentinel, and elevated crystal surge canyon.
  // ===========================================================================
  {
    index: 2,
    code: 'ROOM 02',
    name: 'Gale Atrium',
    subtitle: 'Ride crosswinds & anchor Lyra across the vault',
    width: 1080,
    height: 320,
    spawn: {x: 34, y: 190},
    platforms: [
      // Starting terrace
      {id: 's2_start', x: 0, y: 234, w: 112, h: 86},
      // Pit 1 bed + backup harmonic bridge
      {id: 's2_pit1_bed', x: 112, y: 294, w: 156, h: 26},
      {id: 's2_ghost1', x: 156, y: 232, w: 68, h: 12, harmonic: true},
      // Crosswind landing terrace
      {id: 's2_land1', x: 268, y: 218, w: 84, h: 102},
      // Updraft shaft floor
      {id: 's2_shaft_floor', x: 352, y: 268, w: 56, h: 52},
      // Upper atrium gallery (with checkpoint)
      {id: 's2_upper1', x: 408, y: 124, w: 108, h: 16},
      // Mid abyss floor
      {id: 's2_mid_bed', x: 408, y: 294, w: 266, h: 26},
      // Anchor stepping harmonic bridges
      {id: 's2_ghost2', x: 530, y: 146, w: 56, h: 12, harmonic: true},
      {id: 's2_ghost3', x: 604, y: 130, w: 56, h: 12, harmonic: true},
      // Central stone bastion
      {id: 's2_mid_pillar', x: 674, y: 162, w: 72, h: 158},
      // Crystal canyon floor
      {id: 's2_canyon_bed', x: 746, y: 294, w: 242, h: 26},
      // Canyon rescue floor under updraft
      {id: 's2_rescue_floor', x: 816, y: 268, w: 52, h: 52},
      // Far canyon harmonic step
      {id: 's2_ghost4', x: 924, y: 168, w: 50, h: 12, harmonic: true},
      // Goal Shrine summit
      {id: 's2_goal', x: 988, y: 132, w: 92, h: 188},
    ],
    windTunnels: [
      // Horizontal tailwind jet
      {id: 's2_wt1', x: 118, y: 168, w: 144, h: 50, vx: 235, vy: -38},
      // Vertical atrium shaft
      {id: 's2_wt2', x: 356, y: 74, w: 48, h: 194, vx: 0, vy: -380},
      // Canyon rescue updraft
      {id: 's2_wt3', x: 820, y: 146, w: 44, h: 122, vx: 0, vy: -360},
    ],
    crystals: [
      {id: 's2_c1', x: 786, y: 138},
      {id: 's2_c2', x: 868, y: 112},
      {id: 's2_c3', x: 944, y: 124},
    ],
    hazards: [
      {id: 's2_sp1', x: 116, y: 278, w: 148, h: 16},
      {id: 's2_sp2', x: 416, y: 278, w: 250, h: 16},
      {id: 's2_sp3', x: 750, y: 278, w: 64, h: 16},
      {id: 's2_sp4', x: 872, y: 278, w: 112, h: 16},
    ],
    checkpoints: [{id: 's2_cp1', x: 444, y: 124}],
    shards: [
      {id: 's2_sh1', x: 186, y: 186},
      {id: 's2_sh2', x: 380, y: 144},
      {id: 's2_sh3', x: 558, y: 120},
      {id: 's2_sh4', x: 632, y: 104},
      {id: 's2_sh5', x: 828, y: 104},
      {id: 's2_sh6', x: 906, y: 98},
      {id: 's2_sh7', x: 956, y: 142},
    ],
    sentinels: [
      {id: 's2_sen1', x: 560, y: 102, minX: 492, maxX: 646, speed: 58, bobAmp: 5},
    ],
    goal: {x: 1034, y: 132},
  },

  // ===========================================================================
  // STAGE 3: ROOM 03 — CELESTIAL SPIRE (1220x340)
  // Multi-tier harmonic climb, patrolling Void Sentinels, wind corridors, and
  // sustained 3-crystal Lydian surge finale to the Astral Sanctuary Shrine.
  // ===========================================================================
  {
    index: 3,
    code: 'ROOM 03',
    name: 'Celestial Spire',
    subtitle: 'Chain Lydian surges past sentinels to the Sanctuary',
    width: 1220,
    height: 340,
    spawn: {x: 34, y: 204},
    platforms: [
      // Starting terrace
      {id: 's3_start', x: 0, y: 248, w: 108, h: 92},
      // Early abyss bed
      {id: 's3_bed1', x: 108, y: 314, w: 164, h: 26},
      // Two-tier harmonic ascent
      {id: 's3_ghost1', x: 122, y: 222, w: 58, h: 12, harmonic: true},
      {id: 's3_ghost2', x: 196, y: 192, w: 58, h: 12, harmonic: true},
      // Sentinel bastion
      {id: 's3_bastion', x: 272, y: 186, w: 94, h: 154},
      // Mid chasm floor
      {id: 's3_bed2', x: 366, y: 314, w: 194, h: 26},
      // Backup harmonic step mid chasm
      {id: 's3_ghost3', x: 454, y: 204, w: 56, h: 12, harmonic: true},
      // Mid-spire Checkpoint Sanctuary
      {id: 's3_mid', x: 560, y: 176, w: 96, h: 164},
      // Shaft base
      {id: 's3_shaft_floor', x: 656, y: 276, w: 60, h: 64},
      // Upper gallery
      {id: 's3_upper', x: 716, y: 118, w: 90, h: 16},
      // Finale chasm bed
      {id: 's3_bed3', x: 716, y: 314, w: 398, h: 26},
      // Finale rescue updraft floor
      {id: 's3_rescue_floor', x: 992, y: 276, w: 52, h: 64},
      // Finale harmonic step 1
      {id: 's3_ghost4', x: 822, y: 140, w: 52, h: 12, harmonic: true},
      // Finale harmonic recovery ledge
      {id: 's3_ghost5', x: 932, y: 192, w: 50, h: 12, harmonic: true},
      // Astral Sanctuary Summit
      {id: 's3_goal', x: 1114, y: 122, w: 106, h: 218},
    ],
    windTunnels: [
      // Tailwind rush
      {id: 's3_wt1', x: 426, y: 132, w: 124, h: 48, vx: 240, vy: -45},
      // Tall rising spire shaft
      {id: 's3_wt2', x: 662, y: 68, w: 48, h: 208, vx: 0, vy: -395},
      // Finale rescue updraft
      {id: 's3_wt3', x: 996, y: 152, w: 44, h: 124, vx: 0, vy: -375},
    ],
    crystals: [
      {id: 's3_c1', x: 404, y: 150},
      {id: 's3_c2', x: 900, y: 124},
      {id: 's3_c3', x: 974, y: 104},
      {id: 's3_c4', x: 1054, y: 118},
    ],
    hazards: [
      {id: 's3_sp1', x: 112, y: 298, w: 156, h: 16},
      {id: 's3_sp2', x: 372, y: 298, w: 184, h: 16},
      {id: 's3_sp3', x: 722, y: 298, w: 264, h: 16},
      {id: 's3_sp4', x: 1048, y: 298, w: 62, h: 16},
    ],
    checkpoints: [{id: 's3_cp1', x: 604, y: 176}],
    shards: [
      {id: 's3_sh1', x: 150, y: 196},
      {id: 's3_sh2', x: 224, y: 166},
      {id: 's3_sh3', x: 486, y: 146},
      {id: 's3_sh4', x: 686, y: 148},
      {id: 's3_sh5', x: 848, y: 114},
      {id: 's3_sh6', x: 938, y: 92},
      {id: 's3_sh7', x: 1016, y: 96},
      {id: 's3_sh8', x: 1084, y: 96},
    ],
    sentinels: [
      {id: 's3_sen1', x: 318, y: 140, minX: 274, maxX: 392, speed: 62, bobAmp: 6},
      {id: 's3_sen2', x: 840, y: 174, minX: 760, maxX: 912, speed: 68, bobAmp: 6},
    ],
    goal: {x: 1168, y: 122},
  },

  // ===========================================================================
  // STAGES 4-7 (added 2026-12-08 by Zephyr for Ultrademic Studios)
  // Generated by tools/gen_levels.py: edit that file and re-run it, or edit
  // here by hand. New platform kinds: crumble (falls after you stand on it)
  // and hidden (revealed by Lyra's Lumen Sight).
  // 4 Ward Vault (Starlight Ward) -> 5 Crumbling Causeway -> 6 Lantern Depths
  // (Lumen Sight) -> 7 The Resonant Crown (everything together).
  // ===========================================================================
  {
    index: 4,
    code: 'ROOM 04',
    name: 'Ward Vault',
    subtitle: 'Lyra learns the Starlight Ward. Hop sentinels and thorns',
    width: 1320,
    height: 320,
    spawn: {x: 34, y: 196},
    platforms: [
      // Starting terrace
      {id: 's4_start', x: 0, y: 240, w: 120, h: 80},
      {id: 's4_bed_1', x: 120, y: 294, w: 150, h: 26},
      // Twin harmonic bridges over the first thorn pit
      {id: 's4_g1', x: 130, y: 236, w: 60, h: 12, harmonic: true},
      {id: 's4_g2', x: 200, y: 236, w: 60, h: 12, harmonic: true},
      // Sentinel landing (jump it, or Ward through it)
      {id: 's4_a', x: 270, y: 240, w: 130, h: 80},
      {id: 's4_bed_2', x: 400, y: 294, w: 160, h: 26},
      {id: 's4_g3', x: 414, y: 232, w: 56, h: 12, harmonic: true},
      {id: 's4_g4', x: 486, y: 224, w: 56, h: 12, harmonic: true},
      // Checkpoint terrace
      {id: 's4_b', x: 560, y: 226, w: 110, h: 94},
      // Stair up
      {id: 's4_c', x: 690, y: 190, w: 70, h: 130},
      // Upper vault ledge + checkpoint
      {id: 's4_d', x: 780, y: 150, w: 100, h: 170},
      {id: 's4_bed_3', x: 860, y: 294, w: 330, h: 26},
      // Aerial stepping stones under a patrolling sentinel
      {id: 's4_e1', x: 890, y: 172, w: 44, h: 12},
      {id: 's4_e2', x: 958, y: 160, w: 44, h: 12},
      {id: 's4_e3', x: 1026, y: 176, w: 44, h: 12},
      {id: 's4_e4', x: 1094, y: 166, w: 44, h: 12},
      // Goal Shrine terrace
      {id: 's4_goal', x: 1190, y: 156, w: 130, h: 164},
    ],
    windTunnels: [
    ],
    crystals: [
    ],
    hazards: [
      {id: 's4_sp_1', x: 124, y: 278, w: 142, h: 16},
      {id: 's4_sp_2', x: 404, y: 278, w: 152, h: 16},
      {id: 's4_sp_3', x: 864, y: 278, w: 322, h: 16},
    ],
    checkpoints: [
      {id: 's4_cp_1', x: 610, y: 226},
      {id: 's4_cp_2', x: 830, y: 150},
    ],
    shards: [
      {id: 's4_sh1', x: 160, y: 206},
      {id: 's4_sh2', x: 300, y: 196},
      {id: 's4_sh3', x: 445, y: 196},
      {id: 's4_sh4', x: 515, y: 180},
      {id: 's4_sh5', x: 600, y: 190},
      {id: 's4_sh6', x: 725, y: 150},
      {id: 's4_sh7', x: 812, y: 110},
      {id: 's4_sh8', x: 910, y: 132},
      {id: 's4_sh9', x: 980, y: 120},
      {id: 's4_sh10', x: 1050, y: 136},
      {id: 's4_sh11', x: 1114, y: 126},
      {id: 's4_sh12', x: 1260, y: 126},
    ],
    sentinels: [
      {id: 's4_sen1', x: 335, y: 222, minX: 284, maxX: 386, speed: 58, bobAmp: 4},
      {id: 's4_sen2', x: 995, y: 90, minX: 890, maxX: 1100, speed: 64, bobAmp: 6},
    ],
    goal: {x: 1255, y: 156},
  },
  {
    index: 5,
    code: 'ROOM 05',
    name: 'Crumbling Causeway',
    subtitle: 'Keep moving: the old stones fall away beneath you',
    width: 1440,
    height: 320,
    spawn: {x: 34, y: 192},
    platforms: [
      // Starting terrace
      {id: 's5_start', x: 0, y: 236, w: 110, h: 84},
      {id: 's5_bed_1', x: 110, y: 294, w: 480, h: 26},
      // Crumbling causeway stone
      {id: 's5_k1', x: 146, y: 236, w: 48, h: 12, crumble: true},
      {id: 's5_k2', x: 234, y: 236, w: 48, h: 12, crumble: true},
      {id: 's5_k3', x: 322, y: 230, w: 48, h: 12, crumble: true},
      {id: 's5_k4', x: 410, y: 222, w: 48, h: 12, crumble: true},
      {id: 's5_k5', x: 498, y: 230, w: 48, h: 12, crumble: true},
      // Checkpoint island
      {id: 's5_l1', x: 590, y: 228, w: 90, h: 92},
      {id: 's5_bed_2', x: 680, y: 294, w: 180, h: 26},
      // Crosswind landing
      {id: 's5_l2', x: 860, y: 220, w: 76, h: 100},
      {id: 's5_bed_3', x: 936, y: 294, w: 404, h: 26},
      // Crumbling stair
      {id: 's5_u1', x: 968, y: 204, w: 48, h: 12, crumble: true},
      {id: 's5_u2', x: 1044, y: 180, w: 48, h: 12, crumble: true},
      {id: 's5_u3', x: 1120, y: 156, w: 48, h: 12, crumble: true},
      {id: 's5_u4', x: 1196, y: 132, w: 48, h: 12, crumble: true},
      // Rest stone before the summit
      {id: 's5_t', x: 1274, y: 128, w: 60, h: 12},
      // Goal Shrine terrace
      {id: 's5_goal', x: 1350, y: 140, w: 90, h: 180},
    ],
    windTunnels: [
      {id: 's5_wt_1', x: 684, y: 176, w: 160, h: 52, vx: 235, vy: -38},
    ],
    crystals: [
    ],
    hazards: [
      {id: 's5_sp_1', x: 114, y: 278, w: 472, h: 16},
      {id: 's5_sp_2', x: 684, y: 278, w: 172, h: 16},
      {id: 's5_sp_3', x: 940, y: 278, w: 396, h: 16},
    ],
    checkpoints: [
      {id: 's5_cp_1', x: 625, y: 228},
      {id: 's5_cp_2', x: 898, y: 220},
    ],
    shards: [
      {id: 's5_sh1', x: 170, y: 204},
      {id: 's5_sh2', x: 258, y: 204},
      {id: 's5_sh3', x: 346, y: 198},
      {id: 's5_sh4', x: 434, y: 190},
      {id: 's5_sh5', x: 522, y: 198},
      {id: 's5_sh6', x: 630, y: 196},
      {id: 's5_sh7', x: 730, y: 150},
      {id: 's5_sh8', x: 800, y: 150},
      {id: 's5_sh9', x: 890, y: 188},
      {id: 's5_sh10', x: 992, y: 172},
      {id: 's5_sh11', x: 1068, y: 148},
      {id: 's5_sh12', x: 1144, y: 124},
      {id: 's5_sh13', x: 1220, y: 100},
      {id: 's5_sh14', x: 1300, y: 96},
    ],
    sentinels: [
      {id: 's5_sen1', x: 1150, y: 72, minX: 1050, maxX: 1250, speed: 62, bobAmp: 5},
    ],
    goal: {x: 1396, y: 140},
  },
  {
    index: 6,
    code: 'ROOM 06',
    name: 'Lantern Depths',
    subtitle: 'Lyra lights the dark. Reveal hidden stones with Lumen Sight',
    width: 1620,
    height: 340,
    spawn: {x: 34, y: 206},
    platforms: [
      // Starting terrace
      {id: 's6_start', x: 0, y: 250, w: 110, h: 90},
      {id: 's6_bed_1', x: 110, y: 314, w: 1420, h: 26},
      // Hidden stones: cast Lumen Sight (V) to reveal them
      {id: 's6_h1', x: 138, y: 246, w: 56, h: 12, hidden: true},
      {id: 's6_h2', x: 224, y: 238, w: 56, h: 12, hidden: true},
      {id: 's6_h3', x: 310, y: 230, w: 56, h: 12, hidden: true},
      {id: 's6_h4', x: 396, y: 238, w: 56, h: 12, hidden: true},
      // Rest stop + checkpoint
      {id: 's6_r1', x: 482, y: 246, w: 90, h: 94},
      // Hidden climb
      {id: 's6_v1', x: 596, y: 214, w: 48, h: 12, hidden: true},
      {id: 's6_v2', x: 668, y: 182, w: 48, h: 12, hidden: true},
      {id: 's6_v3', x: 740, y: 150, w: 48, h: 12, hidden: true},
      {id: 's6_v4', x: 812, y: 150, w: 48, h: 12, hidden: true},
      // High rest stop under a sentinel
      {id: 's6_r2', x: 884, y: 150, w: 90, h: 190},
      // Descent: hidden, hidden, crumble, hidden
      {id: 's6_d1', x: 990, y: 170, w: 50, h: 12, hidden: true},
      {id: 's6_d2', x: 1060, y: 190, w: 50, h: 12, hidden: true},
      {id: 's6_d3', x: 1130, y: 200, w: 50, h: 12, crumble: true},
      {id: 's6_d4', x: 1200, y: 190, w: 50, h: 12, hidden: true},
      // Rest stop + checkpoint
      {id: 's6_r3', x: 1280, y: 190, w: 90, h: 150},
      // Final climb
      {id: 's6_e1', x: 1394, y: 160, w: 46, h: 12, hidden: true},
      {id: 's6_e2', x: 1462, y: 130, w: 46, h: 12, hidden: true},
      // Goal Shrine terrace
      {id: 's6_goal', x: 1530, y: 130, w: 90, h: 210},
    ],
    windTunnels: [
    ],
    crystals: [
    ],
    hazards: [
      {id: 's6_sp_1', x: 114, y: 298, w: 1412, h: 16},
    ],
    checkpoints: [
      {id: 's6_cp_1', x: 520, y: 246},
      {id: 's6_cp_2', x: 1320, y: 190},
    ],
    shards: [
      {id: 's6_sh1', x: 166, y: 208},
      {id: 's6_sh2', x: 252, y: 200},
      {id: 's6_sh3', x: 338, y: 192},
      {id: 's6_sh4', x: 424, y: 200},
      {id: 's6_sh5', x: 620, y: 176},
      {id: 's6_sh6', x: 692, y: 144},
      {id: 's6_sh7', x: 764, y: 112},
      {id: 's6_sh8', x: 836, y: 112},
      {id: 's6_sh9', x: 1015, y: 132},
      {id: 's6_sh10', x: 1085, y: 152},
      {id: 's6_sh11', x: 1155, y: 162},
      {id: 's6_sh12', x: 1225, y: 152},
      {id: 's6_sh13', x: 1417, y: 122},
      {id: 's6_sh14', x: 1485, y: 92},
    ],
    sentinels: [
      {id: 's6_sen1', x: 945, y: 90, minX: 900, maxX: 990, speed: 52, bobAmp: 4},
      {id: 's6_sen2', x: 1095, y: 108, minX: 1000, maxX: 1190, speed: 60, bobAmp: 5},
    ],
    goal: {x: 1575, y: 130},
  },
  {
    index: 7,
    code: 'ROOM 07',
    name: 'The Resonant Crown',
    subtitle: 'Every wind, every note: the final climb',
    width: 2000,
    height: 340,
    spawn: {x: 34, y: 206},
    platforms: [
      // Starting terrace
      {id: 's7_start', x: 0, y: 250, w: 110, h: 90},
      {id: 's7_bed_1', x: 110, y: 314, w: 170, h: 26},
      // Opening ghost bridges
      {id: 's7_g1', x: 124, y: 246, w: 56, h: 12, harmonic: true},
      {id: 's7_g2', x: 196, y: 240, w: 56, h: 12, harmonic: true},
      // Sentinel landing
      {id: 's7_a', x: 280, y: 244, w: 90, h: 96},
      {id: 's7_bed_2', x: 370, y: 314, w: 530, h: 26},
      // Crumbling causeway
      {id: 's7_k1', x: 392, y: 244, w: 48, h: 12, crumble: true},
      {id: 's7_k2', x: 480, y: 244, w: 48, h: 12, crumble: true},
      {id: 's7_k3', x: 568, y: 236, w: 48, h: 12, crumble: true},
      // Checkpoint island
      {id: 's7_b', x: 656, y: 230, w: 70, h: 110},
      // Crosswind landing
      {id: 's7_c', x: 890, y: 222, w: 80, h: 118},
      // Shaft floor
      {id: 's7_f', x: 970, y: 276, w: 70, h: 64},
      {id: 's7_bed_3', x: 1040, y: 314, w: 330, h: 26},
      // Hidden stones above the updraft
      {id: 's7_h1', x: 1060, y: 120, w: 56, h: 12, hidden: true},
      {id: 's7_h2', x: 1130, y: 104, w: 56, h: 12, hidden: true},
      {id: 's7_h3', x: 1200, y: 120, w: 56, h: 12, hidden: true},
      // Rest stop + checkpoint
      {id: 's7_r2', x: 1280, y: 130, w: 90, h: 210},
      // Surge chasm recovery ledges
      {id: 's7_gh1', x: 1440, y: 190, w: 50, h: 12, harmonic: true},
      {id: 's7_gh2', x: 1560, y: 170, w: 50, h: 12, harmonic: true},
      // Rescue floor under updraft
      {id: 's7_rescue', x: 1500, y: 276, w: 52, h: 64},
      {id: 's7_bed_4', x: 1370, y: 314, w: 270, h: 26},
      // Far ledge + checkpoint
      {id: 's7_r3', x: 1640, y: 128, w: 70, h: 212},
      // Final climb
      {id: 's7_q1', x: 1726, y: 110, w: 46, h: 12, crumble: true},
      {id: 's7_q2', x: 1796, y: 92, w: 46, h: 12, crumble: true},
      {id: 's7_z1', x: 1862, y: 100, w: 40, h: 12, hidden: true},
      // Goal Shrine terrace
      {id: 's7_goal', x: 1930, y: 96, w: 70, h: 244},
    ],
    windTunnels: [
      {id: 's7_wt_1', x: 726, y: 176, w: 150, h: 52, vx: 235, vy: -38},
      {id: 's7_wt_2', x: 990, y: 80, w: 44, h: 196, vx: 0, vy: -380},
      {id: 's7_wt_3', x: 1504, y: 150, w: 44, h: 126, vx: 0, vy: -375},
    ],
    crystals: [
      {id: 's7_c_1', x: 1420, y: 118},
      {id: 's7_c_2', x: 1500, y: 104},
      {id: 's7_c_3', x: 1580, y: 118},
    ],
    hazards: [
      {id: 's7_sp_1', x: 114, y: 298, w: 162, h: 16},
      {id: 's7_sp_2', x: 374, y: 298, w: 522, h: 16},
      {id: 's7_sp_3', x: 1044, y: 298, w: 322, h: 16},
      {id: 's7_sp_4', x: 1374, y: 298, w: 262, h: 16},
    ],
    checkpoints: [
      {id: 's7_cp_1', x: 692, y: 230},
      {id: 's7_cp_2', x: 1320, y: 130},
      {id: 's7_cp_3', x: 1675, y: 128},
    ],
    shards: [
      {id: 's7_sh1', x: 150, y: 214},
      {id: 's7_sh2', x: 222, y: 208},
      {id: 's7_sh3', x: 306, y: 212},
      {id: 's7_sh4', x: 416, y: 212},
      {id: 's7_sh5', x: 504, y: 212},
      {id: 's7_sh6', x: 592, y: 204},
      {id: 's7_sh7', x: 690, y: 196},
      {id: 's7_sh8', x: 780, y: 150},
      {id: 's7_sh9', x: 930, y: 190},
      {id: 's7_sh10', x: 1008, y: 60},
      {id: 's7_sh11', x: 1088, y: 88},
      {id: 's7_sh12', x: 1158, y: 72},
      {id: 's7_sh13', x: 1228, y: 88},
      {id: 's7_sh14', x: 1320, y: 98},
      {id: 's7_sh15', x: 1450, y: 150},
      {id: 's7_sh16', x: 1580, y: 134},
      {id: 's7_sh17', x: 1750, y: 78},
      {id: 's7_sh18', x: 1820, y: 60},
      {id: 's7_sh19', x: 1880, y: 68},
      {id: 's7_sh20', x: 1960, y: 64},
    ],
    sentinels: [
      {id: 's7_sen1', x: 325, y: 226, minX: 284, maxX: 366, speed: 58, bobAmp: 4},
      {id: 's7_sen2', x: 1790, y: 30, minX: 1720, maxX: 1860, speed: 64, bobAmp: 6},
    ],
    goal: {x: 1965, y: 96},
  },

  {
    index: 8,
    code: 'ROOM 08',
    name: 'Mender\'s Glade',
    subtitle: 'Lyra learns to Heal. Sentinels and thorns, with a rest stop',
    width: 1400,
    height: 320,
    spawn: {x: 34, y: 196},
    platforms: [
      // Starting terrace
      {id: 's8_start', x: 0, y: 240, w: 120, h: 80},
      {id: 's8_bed_1', x: 120, y: 294, w: 130, h: 26},
      // Ghost bridges over the first thorn pit
      {id: 's8_g1', x: 128, y: 236, w: 56, h: 12, harmonic: true},
      {id: 's8_g2', x: 194, y: 236, w: 56, h: 12, harmonic: true},
      // Sentinel landing: if it bumps you, Lyra can Heal (H)
      {id: 's8_a', x: 252, y: 240, w: 130, h: 80},
      {id: 's8_b', x: 402, y: 214, w: 60, h: 106},
      {id: 's8_c', x: 482, y: 188, w: 80, h: 132},
      {id: 's8_bed_2', x: 562, y: 294, w: 230, h: 26},
      // Stepping stones under a patrolling sentinel
      {id: 's8_s1', x: 590, y: 196, w: 44, h: 12},
      {id: 's8_s2', x: 660, y: 184, w: 44, h: 12},
      {id: 's8_s3', x: 730, y: 196, w: 44, h: 12},
      // Checkpoint terrace
      {id: 's8_d', x: 810, y: 190, w: 110, h: 130},
      // Quiet glade: a good spot to Heal
      {id: 's8_e', x: 940, y: 226, w: 100, h: 94},
      {id: 's8_bed_3', x: 1040, y: 294, w: 150, h: 26},
      {id: 's8_g3', x: 1048, y: 222, w: 56, h: 12, harmonic: true},
      {id: 's8_g4', x: 1114, y: 222, w: 56, h: 12, harmonic: true},
      {id: 's8_f', x: 1190, y: 226, w: 110, h: 94},
      // Goal Shrine terrace
      {id: 's8_goal', x: 1320, y: 200, w: 80, h: 120},
    ],
    windTunnels: [
    ],
    crystals: [
    ],
    hazards: [
      {id: 's8_sp_1', x: 124, y: 278, w: 122, h: 16},
      {id: 's8_sp_2', x: 566, y: 278, w: 222, h: 16},
      {id: 's8_sp_3', x: 1044, y: 278, w: 142, h: 16},
    ],
    checkpoints: [
      {id: 's8_cp_1', x: 850, y: 190},
      {id: 's8_cp_2', x: 980, y: 226},
    ],
    shards: [
      {id: 's8_sh1', x: 160, y: 206},
      {id: 's8_sh2', x: 290, y: 196},
      {id: 's8_sh3', x: 430, y: 182},
      {id: 's8_sh4', x: 510, y: 156},
      {id: 's8_sh5', x: 612, y: 160},
      {id: 's8_sh6', x: 682, y: 150},
      {id: 's8_sh7', x: 752, y: 162},
      {id: 's8_sh8', x: 840, y: 158},
      {id: 's8_sh9', x: 968, y: 194},
      {id: 's8_sh10', x: 1076, y: 190},
      {id: 's8_sh11', x: 1140, y: 190},
      {id: 's8_sh12', x: 1360, y: 166},
    ],
    sentinels: [
      {id: 's8_sen1', x: 317, y: 218, minX: 266, maxX: 368, speed: 56, bobAmp: 4},
      {id: 's8_sen2', x: 680, y: 112, minX: 590, maxX: 770, speed: 62, bobAmp: 6},
    ],
    goal: {x: 1360, y: 200},
  },
  {
    index: 9,
    code: 'ROOM 09',
    name: 'Drifting Bridges',
    subtitle: 'Platforms that glide. Hop on, ride, hop off',
    width: 1580,
    height: 340,
    spawn: {x: 34, y: 202},
    platforms: [
      // Starting terrace
      {id: 's9_start', x: 0, y: 246, w: 110, h: 94},
      {id: 's9_bed_1', x: 110, y: 314, w: 230, h: 26},
      // Your first moving platform: it slows at both ends
      {id: 's9_m1', x: 122, y: 246, w: 64, h: 12, move: {dx: 130, dy: 0, period: 5.0}},
      // Landing + checkpoint
      {id: 's9_l1', x: 340, y: 240, w: 130, h: 100},
      {id: 's9_bed_e', x: 470, y: 314, w: 80, h: 26},
      // A lift: ride it up
      {id: 's9_lift', x: 478, y: 240, w: 56, h: 12, move: {dx: 0, dy: -120, period: 6.4}},
      // Upper ledge
      {id: 's9_u', x: 552, y: 120, w: 100, h: 220},
      {id: 's9_bed_2', x: 652, y: 314, w: 368, h: 26},
      // Two movers with a rest island between them
      {id: 's9_m2', x: 664, y: 128, w: 60, h: 12, move: {dx: 96, dy: 0, period: 4.8}},
      // Rest island
      {id: 's9_r1', x: 836, y: 132, w: 64, h: 208},
      {id: 's9_m3', x: 912, y: 132, w: 60, h: 12, move: {dx: 84, dy: 0, period: 4.4, phase: 0.5}},
      // Far ledge + checkpoint
      {id: 's9_v', x: 1072, y: 132, w: 110, h: 208},
      {id: 's9_bed_3', x: 1182, y: 314, w: 268, h: 26},
      // Stepping stones down
      {id: 's9_w1', x: 1210, y: 176, w: 64, h: 12},
      {id: 's9_w2', x: 1290, y: 212, w: 64, h: 12},
      {id: 's9_w3', x: 1370, y: 246, w: 56, h: 12},
      // Goal Shrine terrace
      {id: 's9_goal', x: 1450, y: 240, w: 130, h: 100},
    ],
    windTunnels: [
    ],
    crystals: [
    ],
    hazards: [
      {id: 's9_sp_1', x: 114, y: 298, w: 222, h: 16},
      {id: 's9_sp_e', x: 474, y: 298, w: 72, h: 16},
      {id: 's9_sp_2', x: 656, y: 298, w: 360, h: 16},
      {id: 's9_sp_3', x: 1186, y: 298, w: 260, h: 16},
    ],
    checkpoints: [
      {id: 's9_cp_1', x: 380, y: 240},
      {id: 's9_cp_2', x: 1110, y: 132},
    ],
    shards: [
      {id: 's9_sh1', x: 150, y: 214},
      {id: 's9_sh2', x: 232, y: 212},
      {id: 's9_sh3', x: 390, y: 206},
      {id: 's9_sh4', x: 506, y: 196},
      {id: 's9_sh5', x: 590, y: 86},
      {id: 's9_sh6', x: 700, y: 98},
      {id: 's9_sh7', x: 776, y: 98},
      {id: 's9_sh8', x: 866, y: 100},
      {id: 's9_sh9', x: 952, y: 100},
      {id: 's9_sh10', x: 1026, y: 100},
      {id: 's9_sh11', x: 1110, y: 100},
      {id: 's9_sh12', x: 1240, y: 142},
      {id: 's9_sh13', x: 1322, y: 178},
      {id: 's9_sh14', x: 1400, y: 214},
      {id: 's9_sh15', x: 1500, y: 206},
    ],
    sentinels: [
      {id: 's9_sen1', x: 920, y: 38, minX: 840, maxX: 1000, speed: 58, bobAmp: 4},
      {id: 's9_sen2', x: 1265, y: 72, minX: 1200, maxX: 1330, speed: 56, bobAmp: 4},
    ],
    goal: {x: 1520, y: 240},
  },
  {
    index: 10,
    code: 'ROOM 10',
    name: 'Gustwind Spire',
    subtitle: 'Gusts that come and go. Wait for the shimmer, then fly',
    width: 1700,
    height: 340,
    spawn: {x: 34, y: 206},
    platforms: [
      // Starting terrace
      {id: 's10_start', x: 0, y: 250, w: 110, h: 90},
      {id: 's10_bed_1', x: 110, y: 314, w: 140, h: 26},
      // Safe stone between the gusts
      {id: 's10_s1', x: 252, y: 254, w: 70, h: 86},
      {id: 's10_bed_2', x: 322, y: 314, w: 160, h: 26},
      // Landing + checkpoint
      {id: 's10_l1', x: 482, y: 250, w: 110, h: 90},
      {id: 's10_bed_3', x: 592, y: 314, w: 48, h: 26},
      // Shaft floor
      {id: 's10_f', x: 640, y: 282, w: 90, h: 58},
      // Top of the shaft
      {id: 's10_u1', x: 712, y: 110, w: 90, h: 230},
      {id: 's10_bed_4', x: 800, y: 314, w: 360, h: 26},
      // Ride the mover, then catch the gust
      {id: 's10_m1', x: 812, y: 116, w: 56, h: 12, move: {dx: 100, dy: 0, period: 4.6}},
      // Little safety island
      {id: 's10_isl', x: 1040, y: 140, w: 44, h: 12},
      // Far ledge + checkpoint
      {id: 's10_v', x: 1170, y: 120, w: 100, h: 220},
      {id: 's10_bed_5', x: 1270, y: 314, w: 250, h: 26},
      // Stepping stones down
      {id: 's10_w1', x: 1296, y: 150, w: 56, h: 12},
      {id: 's10_w2', x: 1376, y: 184, w: 56, h: 12},
      {id: 's10_w3', x: 1456, y: 218, w: 56, h: 12},
      // Goal Shrine terrace
      {id: 's10_goal', x: 1540, y: 250, w: 160, h: 90},
    ],
    windTunnels: [
      {id: 's10_wt_1', x: 112, y: 176, w: 140, h: 74, vx: 220, vy: -30, pulse: {period: 3.4, on: 2.0}},
      {id: 's10_wt_2', x: 322, y: 172, w: 160, h: 76, vx: 220, vy: -30, pulse: {period: 3.4, on: 2.0, phase: 1.7}},
      {id: 's10_wt_3', x: 650, y: 100, w: 56, h: 182, vx: 0, vy: -380, pulse: {period: 4.2, on: 2.6}},
      {id: 's10_wt_4', x: 960, y: 60, w: 190, h: 110, vx: 215, vy: -22, pulse: {period: 4.0, on: 2.2, phase: 0.8}},
    ],
    crystals: [
    ],
    hazards: [
      {id: 's10_sp_1', x: 114, y: 298, w: 132, h: 16},
      {id: 's10_sp_2', x: 326, y: 298, w: 152, h: 16},
      {id: 's10_sp_3', x: 596, y: 298, w: 40, h: 16},
      {id: 's10_sp_4', x: 804, y: 298, w: 352, h: 16},
      {id: 's10_sp_5', x: 1274, y: 298, w: 242, h: 16},
    ],
    checkpoints: [
      {id: 's10_cp_1', x: 520, y: 250},
      {id: 's10_cp_2', x: 1210, y: 120},
    ],
    shards: [
      {id: 's10_sh1', x: 140, y: 150},
      {id: 's10_sh2', x: 286, y: 224},
      {id: 's10_sh3', x: 420, y: 150},
      {id: 's10_sh4', x: 520, y: 216},
      {id: 's10_sh5', x: 672, y: 60},
      {id: 's10_sh6', x: 676, y: 140},
      {id: 's10_sh7', x: 750, y: 78},
      {id: 's10_sh8', x: 840, y: 84},
      {id: 's10_sh9', x: 900, y: 100},
      {id: 's10_sh10', x: 1010, y: 80},
      {id: 's10_sh11', x: 1062, y: 110},
      {id: 's10_sh12', x: 1130, y: 96},
      {id: 's10_sh13', x: 1210, y: 88},
      {id: 's10_sh14', x: 1320, y: 118},
      {id: 's10_sh15', x: 1400, y: 152},
      {id: 's10_sh16', x: 1480, y: 186},
      {id: 's10_sh17', x: 1580, y: 216},
    ],
    sentinels: [
      {id: 's10_sen1', x: 1388, y: 44, minX: 1296, maxX: 1480, speed: 52, bobAmp: 4},
    ],
    goal: {x: 1620, y: 250},
  },
  {
    index: 11,
    code: 'ROOM 11',
    name: 'The Crown Warden',
    subtitle: 'The Warden guards the Crown. Tune a crystal, then surge through it',
    width: 480,
    height: 270,
    spawn: {x: 230, y: 196},
    platforms: [
      // Arena floor
      {id: 's11_floor', x: 0, y: 240, w: 480, h: 30},
      // Left tower (crystal launch pad)
      {id: 's11_tl', x: 0, y: 122, w: 60, h: 148},
      {id: 's11_tl2', x: 60, y: 162, w: 44, h: 108},
      {id: 's11_tl3', x: 104, y: 202, w: 40, h: 68},
      // Right tower (crystal launch pad)
      {id: 's11_tr', x: 420, y: 122, w: 60, h: 148},
      {id: 's11_tr2', x: 376, y: 162, w: 44, h: 108},
      {id: 's11_tr3', x: 336, y: 202, w: 40, h: 68},
    ],
    windTunnels: [
    ],
    crystals: [
      {id: 's11_c_l', x: 88, y: 100},
      {id: 's11_c_r', x: 392, y: 100},
    ],
    hazards: [
    ],
    checkpoints: [
      {id: 's11_cp_l', x: 30, y: 122},
      {id: 's11_cp_r', x: 450, y: 122},
    ],
    shards: [
      {id: 's11_sh1', x: 30, y: 96},
      {id: 's11_sh2', x: 450, y: 96},
      {id: 's11_sh3', x: 122, y: 176},
      {id: 's11_sh4', x: 358, y: 176},
    ],
    sentinels: [
    ],
    goal: {x: 240, y: 240},
    boss: {x: 240, y: 88, hp: 6, openLeftX: 160, openRightX: 320, pillarMinX: 160, pillarMaxX: 320, floorY: 240},
  },
  {
    index: 12,
    code: 'ROOM 12',
    name: 'Bladewind Trial',
    subtitle: 'Slice crystal walls and sentinels with the wind blade',
    width: 1100,
    height: 300,
    spawn: {x: 34, y: 186},
    platforms: [
      // Starting terrace
      {id: 's12_start', x: 0, y: 230, w: 170, h: 70},
      // Crystal wall: slice it (X / SLICE / RT)
      {id: 's12_w1', x: 170, y: 138, w: 16, h: 92, breakable: true},
      // A sentinel patrols here: slice it from the front
      {id: 's12_p2', x: 186, y: 230, w: 150, h: 70},
      {id: 's12_w2', x: 336, y: 130, w: 16, h: 100, breakable: true},
      // Checkpoint
      {id: 's12_p3', x: 352, y: 230, w: 120, h: 70},
      {id: 's12_bed_1', x: 472, y: 274, w: 148, h: 26},
      {id: 's12_s1', x: 492, y: 212, w: 44, h: 12},
      {id: 's12_s2', x: 560, y: 196, w: 44, h: 12},
      // Second sentinel
      {id: 's12_p4', x: 630, y: 226, w: 140, h: 74},
      {id: 's12_w3', x: 770, y: 124, w: 16, h: 102, breakable: true},
      {id: 's12_p5', x: 786, y: 226, w: 140, h: 74},
      // Goal Shrine terrace
      {id: 's12_goal', x: 946, y: 200, w: 154, h: 100},
    ],
    windTunnels: [
    ],
    crystals: [
    ],
    hazards: [
      {id: 's12_sp_1', x: 476, y: 258, w: 140, h: 16},
    ],
    checkpoints: [
      {id: 's12_cp_1', x: 400, y: 230},
      {id: 's12_cp_2', x: 700, y: 226},
    ],
    shards: [
      {id: 's12_sh1', x: 120, y: 200},
      {id: 's12_sh2', x: 250, y: 190},
      {id: 's12_sh3', x: 300, y: 200},
      {id: 's12_sh4', x: 420, y: 196},
      {id: 's12_sh5', x: 514, y: 180},
      {id: 's12_sh6', x: 582, y: 164},
      {id: 's12_sh7', x: 700, y: 190},
      {id: 's12_sh8', x: 850, y: 190},
      {id: 's12_sh9', x: 990, y: 168},
    ],
    sentinels: [
      {id: 's12_sen1', x: 263, y: 216, minX: 204, maxX: 322, speed: 36, bobAmp: 3},
      {id: 's12_sen2', x: 701, y: 212, minX: 646, maxX: 756, speed: 38, bobAmp: 3},
    ],
    goal: {x: 1040, y: 200},
  },

];

// Dress every stage with props (scenery only, never collides)
for (const lvl of LEVELS) {
  lvl.decor = [...(lvl.decor ?? []), ...autoDecor(lvl)];
}

export const TOTAL_LEVELS = LEVELS.length;
