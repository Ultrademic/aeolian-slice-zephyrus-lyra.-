// Local save for Aeolian Slice (stored in this browser's localStorage).
// Keeps: how far you've got, Lyra's unlocked abilities, and your settings.
// Best times / shards per stage already live in the stage-records save
// (see loadStageRecords in DialogueBox.tsx), so they are not duplicated here.

export const SAVE_KEY = 'aeolian_slice_save_v1'; // slot 1 (the original single save lives on here)
export const SLOT_COUNT = 3;
const ACTIVE_SLOT_KEY = 'aeolian_slice_active_slot_v1';
const RECORDS_KEY = 'lyra_zephyrus_stage_records_v1'; // slot 1; other slots add a suffix

/**
 * SAVE SLOTS (v0.4.0)
 * Slot 1 uses the original keys, so an old single save simply *is* slot 1 (that is the migration).
 * Slots 2 and 3 use the same keys with "_slotN" added. One slot is "active" at a time; the rest of the
 * game just calls loadSave/writeSave and they use the active slot.
 */
let activeSlot = 1;
try {
  const n = Number(window.localStorage.getItem(ACTIVE_SLOT_KEY));
  if (n >= 1 && n <= SLOT_COUNT) activeSlot = Math.floor(n);
} catch {
  /* storage blocked: stay on slot 1 */
}
export const getActiveSlot = () => activeSlot;
export function setActiveSlot(n: number): void {
  activeSlot = Math.min(SLOT_COUNT, Math.max(1, Math.floor(n)));
  try {
    window.localStorage.setItem(ACTIVE_SLOT_KEY, String(activeSlot));
  } catch {
    /* ignore */
  }
}
const slotSuffix = (n: number) => (n === 1 ? '' : `_slot${n}`);
export const slotSaveKey = (n: number) => SAVE_KEY + slotSuffix(n);
/** Where this slot's per-stage ranks/times live (used by DialogueBox). */
export const slotRecordsKey = (n: number = activeSlot) => RECORDS_KEY + slotSuffix(n);

export interface LyraAbilities {
  shield: boolean; // Starlight Ward: absorbs one hit
  light: boolean; // Lumen Sight: reveals hidden platforms
  heal: boolean; // Lyra's Heal: restores one heart (v0.4.0)
  blade: boolean; // Zephyrus's wind blade slice (unlocked after the Crown Warden)
}

export interface SaveSettings {
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number; // 0..1
  touchLayout: 'buttons' | 'stick';
}

export interface SaveData {
  version: 2;
  /** Furthest stage you have reached (stages up to this are unlocked). */
  maxStage: number;
  /** Stage that "Continue" starts on. */
  currentStage: number;
  abilities: LyraAbilities;
  settings: SaveSettings;
  updatedAt: string;
  /** Total seconds spent in cleared stages (shown on the slot card). */
  playSeconds?: number;
}

/** Stage at which each Lyra ability is introduced (and unlocked). */
export const ABILITY_UNLOCK_STAGE: Record<keyof LyraAbilities, number> = {
  shield: 4,
  light: 6,
  heal: 8,
  blade: 12, // you reach stage 12 (the Blade Trial) by beating the boss
};

export const DEFAULT_SETTINGS: SaveSettings = {
  musicMuted: false,
  sfxMuted: false,
  musicVolume: 0.22,
  touchLayout: 'buttons',
};

export function abilitiesForStage(maxStage: number): LyraAbilities {
  return {
    shield: maxStage >= ABILITY_UNLOCK_STAGE.shield,
    light: maxStage >= ABILITY_UNLOCK_STAGE.light,
    heal: maxStage >= ABILITY_UNLOCK_STAGE.heal,
    blade: maxStage >= ABILITY_UNLOCK_STAGE.blade,
  };
}

export function newSave(settings: SaveSettings = DEFAULT_SETTINGS): SaveData {
  return {
    version: 2,
    maxStage: 1,
    currentStage: 1,
    abilities: {shield: false, light: false, heal: false, blade: false},
    settings: {...settings},
    updatedAt: new Date().toISOString(),
  };
}

const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : fallback;

/**
 * Reads the save; returns null if there is none or it looks damaged.
 *
 * Save versions:
 *   v1 (v0.3.x): 7 stages, abilities shield + light.
 *   v2 (v0.4.0): 11 stages, adds the `heal` ability.
 * A v1 save is migrated on load. If a v1 player had already finished the old
 * ending (stage 7 cleared, so `beatStage7` is true) they are moved on to the
 * new stage 8 so they can keep playing instead of being stuck at the end.
 */
export function loadSave(totalStages: number, slot: number = activeSlot): SaveData | null {
  try {
    const raw = window.localStorage.getItem(slotSaveKey(slot));
    let beatStage7 = false;
    let recordedSeconds = 0; // fallback play time for saves made before slots existed
    try {
      const recs = JSON.parse(window.localStorage.getItem(slotRecordsKey(slot)) ?? '{}');
      beatStage7 = !!recs['7'];
      for (const r of Object.values(recs) as Array<{bestTime?: number}>) {
        if (r && typeof r.bestTime === 'number' && Number.isFinite(r.bestTime)) recordedSeconds += r.bestTime;
      }
    } catch {
      /* no records */
    }
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || (d.version !== 1 && d.version !== 2)) return null;
    let maxStage = Math.floor(num(d.maxStage, 1, 1, totalStages));
    let currentStage = Math.floor(num(d.currentStage, 1, 1, maxStage));
    if (d.version === 1 && maxStage === 7 && beatStage7) {
      // Migration: they beat the old final stage -> continue on into stage 8.
      maxStage = 8;
      currentStage = 8;
    }
    const s = d.settings ?? {};
    return {
      version: 2,
      maxStage,
      currentStage,
      abilities: {
        shield: !!d.abilities?.shield || maxStage >= ABILITY_UNLOCK_STAGE.shield,
        light: !!d.abilities?.light || maxStage >= ABILITY_UNLOCK_STAGE.light,
        heal: !!d.abilities?.heal || maxStage >= ABILITY_UNLOCK_STAGE.heal,
        blade: !!d.abilities?.blade || maxStage >= ABILITY_UNLOCK_STAGE.blade,
      },
      settings: {
        musicMuted: !!s.musicMuted,
        sfxMuted: !!s.sfxMuted,
        musicVolume: num(s.musicVolume, DEFAULT_SETTINGS.musicVolume, 0, 1),
        touchLayout: s.touchLayout === 'stick' ? 'stick' : 'buttons',
      },
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
      playSeconds: num(d.playSeconds, Math.min(recordedSeconds, 3_600_000), 0, 3_600_000),
    };
  } catch {
    return null;
  }
}

export function writeSave(save: SaveData): void {
  try {
    window.localStorage.setItem(
      slotSaveKey(activeSlot),
      JSON.stringify({...save, updatedAt: new Date().toISOString()}),
    );
  } catch {
    // Storage can be blocked (private mode); the game still plays fine.
  }
}

/** True when there is real progress that "New Game" would erase. */
export function hasProgress(save: SaveData | null): boolean {
  return (
    !!save &&
    (save.maxStage > 1 ||
      save.currentStage > 1 ||
      save.abilities.shield ||
      save.abilities.light ||
      save.abilities.heal ||
      save.abilities.blade)
  );
}

/** What the slot picker shows for each slot. */
export interface SlotSummary {
  slot: number;
  empty: boolean;
  stage: number;
  playSeconds: number;
}
export function slotSummaries(totalStages: number): SlotSummary[] {
  const out: SlotSummary[] = [];
  for (let n = 1; n <= SLOT_COUNT; n++) {
    const d = loadSave(totalStages, n);
    out.push({
      slot: n,
      empty: !hasProgress(d),
      stage: d?.maxStage ?? 1,
      playSeconds: d?.playSeconds ?? 0,
    });
  }
  return out;
}

/** Erase one slot (its save and its stage ranks/times). */
export function deleteSlot(n: number): void {
  try {
    window.localStorage.removeItem(slotSaveKey(n));
    window.localStorage.removeItem(slotRecordsKey(n));
  } catch {
    /* ignore */
  }
}
