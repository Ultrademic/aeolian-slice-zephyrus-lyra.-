// tslint:disable
/* eslint-disable */
import {Sparkles} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {STORAGE_KEYS, THEME} from './constants';
import {gameAudio} from './utils/helper';
import {slotRecordsKey} from './save';

export type DialogueSpeaker = 'zephyrus' | 'lyra';

export interface DialogueLine {
  speaker: DialogueSpeaker;
  text: string;
}

export type DialogueContext =
  | 'stage1_intro'
  | 'stage2_intro'
  | 'stage3_intro'
  | 'stage4_intro'
  | 'stage5_intro'
  | 'stage6_intro'
  | 'stage7_intro'
  | 'stage8_intro'
  | 'stage9_intro'
  | 'stage10_intro'
  | 'stage11_intro'
  | 'stage12_intro'
  | 'victory_outro';

export interface DialogueSequence {
  context: DialogueContext;
  lines: DialogueLine[];
}

export const DIALOGUE_SCRIPTS: Record<DialogueContext, DialogueLine[]> = {
  stage1_intro: [
    {
      speaker: 'lyra',
      text: 'The Whispering Spire has fallen silent, Zephyrus. Void thorns now guard the shattered terraces.',
    },
    {
      speaker: 'zephyrus',
      text: "Then we wake it with wind and starlight. Cast your Harmonic Pulses—I'll cross every ghost bridge you weave.",
    },
    {
      speaker: 'lyra',
      text: 'Tune the Frequency Crystals with my pulse, then Gale Dash straight through to chain an Aeolian Surge!',
    },
    {
      speaker: 'zephyrus',
      text: 'Ride the emerald updrafts, steer the gale mid-freeze... Let us awaken the summit shrine together.',
    },
  ],
  stage2_intro: [
    {
      speaker: 'zephyrus',
      text: 'The crosswinds howl fiercely in the Gale Atrium—and Void Sentinels now patrol the upper vaults.',
    },
    {
      speaker: 'lyra',
      text: 'Anchor my starlight in mid-air to steady your harmonic bridges. Stay light on the drafts, partner!',
    },
  ],
  stage3_intro: [
    {
      speaker: 'lyra',
      text: 'Beyond these sentinel corridors waits the Celestial Spire crown. But the astral winds still carry on past it...',
    },
    {
      speaker: 'zephyrus',
      text: 'One last climb. Tune every crystal along the chasm and let our Lydian chord ring across the heavens!',
    },
  ],
  stage4_intro: [
    {
      speaker: 'lyra',
      text: 'Zephyrus, listen. While you flew, I learned something new: the Starlight Ward. Press C (or tap WARD) and I will wrap you in a shell of starlight.',
    },
    {
      speaker: 'zephyrus',
      text: 'A shield made of starlight? Then those sentinels and thorns need to watch out.',
    },
    {
      speaker: 'lyra',
      text: 'It blocks one hit, then needs a moment to recharge. Choose your moment well. Welcome to the Ward Vault!',
    },
  ],
  stage5_intro: [
    {
      speaker: 'zephyrus',
      text: 'These old stones are crumbling under my feet! Keep moving, Lyra!',
    },
    {
      speaker: 'lyra',
      text: 'The Crumbling Causeway is falling apart, but the stones return after a while. Do not linger. Ride the crosswinds, and the Ward can save you from a sentinel.',
    },
  ],
  stage6_intro: [
    {
      speaker: 'lyra',
      text: 'It is so dark down here, Zephyrus... wait. Something is answering my light. Press V (or tap LIGHT) for Lumen Sight!',
    },
    {
      speaker: 'zephyrus',
      text: 'Hidden stones that shimmer into place? Lead the way, little star.',
    },
    {
      speaker: 'lyra',
      text: 'They only stay solid for a few seconds. Cast the light, then cross before they fade!',
    },
  ],
  stage7_intro: [
    {
      speaker: 'zephyrus',
      text: 'The Resonant Crown. Everything we have learned, all in one climb.',
    },
    {
      speaker: 'lyra',
      text: 'Pulse, anchor, Ward and Light. Together, Zephyrus, we play every note until the last chord rings out.',
    },
  ],
  stage8_intro: [
    {
      speaker: 'zephyrus',
      text: 'The Crown rang out, but the song is not finished. Something still echoes from higher up. Lyra, are you hurt? You are glowing differently.',
    },
    {
      speaker: 'lyra',
      text: 'Not hurt. Changed. The Crown taught me something while it sang: Heal. Press H (or tap HEAL, or squeeze a trigger) and I will mend one of your hearts.',
    },
    {
      speaker: 'zephyrus',
      text: 'One heart at a time. That is a lot of comfort for one little star.',
    },
    {
      speaker: 'lyra',
      text: 'It needs a long rest between casts, so save it for when it counts. If your hearts are already full I will not waste it. Welcome to Mender\'s Glade.',
    },
  ],
  stage9_intro: [
    {
      speaker: 'lyra',
      text: 'The old bridges here were built to drift, Zephyrus. Step onto a moving stone and it will carry you along.',
    },
    {
      speaker: 'zephyrus',
      text: 'Slow at the ends, so I can hop on and off. Ride the middle, jump at the edge. Easy as a breeze.',
    },
  ],
  stage10_intro: [
    {
      speaker: 'zephyrus',
      text: 'These winds come and go like breathing. Look: the air shimmers right before a gust begins.',
    },
    {
      speaker: 'lyra',
      text: 'Wait for the shimmer, then launch into it. There is always a safe stone nearby if you miss your moment.',
    },
  ],
  stage11_intro: [
    {
      speaker: 'lyra',
      text: 'Zephyrus... the Crown has a Warden, and it does not want the song to finish. Look how it watches us.',
    },
    {
      speaker: 'zephyrus',
      text: 'Then we answer it the only way we know. How do we hurt a guardian made of void and stone?',
    },
    {
      speaker: 'lyra',
      text: 'Its core only opens after its light pillars. Watch the pink warnings, dodge the strikes, then pulse the crystal on the tower and surge straight through it into the glowing core!',
    },
    {
      speaker: 'zephyrus',
      text: 'The towers are safe ground, and you will be right behind me with a Heal if I need it. Let us ring this Crown properly.',
    },
  ],
  stage12_intro: [
    {
      speaker: 'zephyrus',
      text: 'Lyra, look. The wind gathers in my hand and holds an edge. A blade made of breeze.',
    },
    {
      speaker: 'lyra',
      text: 'The Crown left it for you, Zephyrus. Press X (or tap SLICE, or squeeze the right trigger) to carve a green arc—tap three times to unleash a traveling Wind Wave!',
    },
    {
      speaker: 'zephyrus',
      text: 'It cuts sentinels, snips hanging vines, and shatters crystal walls. Let us test its edge before the road ahead gets harder.',
    },
  ],
  victory_outro: [
    {
      speaker: 'lyra',
      text: 'It is over! The Warden is quiet, and the Resonant Crown is singing for real this time. Every spire, constellation and crystal answers in harmony!',
    },
    {
      speaker: 'zephyrus',
      text: 'Wind and starlight, unbroken. We learned to heal, to drift, to ride the gusts, and to stand up to the dark together.',
    },
    {
      speaker: 'lyra',
      text: 'And the astral currents are calling again. Wherever they lead next, we fly together.',
    },
    {
      speaker: 'zephyrus',
      text: 'Chapter one is done, little star. And my hands feel strange, like the wind is folding itself into an edge. Whatever that is, I think the real adventure starts now.',
    },
  ],
};

// ============================================================================
// RESONANCE RANK & PERSISTENT STAGE RECORDS
// ============================================================================

export type ResonanceRank = 'S' | 'A' | 'B' | 'C';

const RANK_ORDER: Record<ResonanceRank, number> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

export interface StageRecord {
  bestRank: ResonanceRank;
  bestScore: number;
  bestTime: number;
  maxChain: number;
  bestShards: number;
  totalShards: number;
}

export type StageRecordsMap = Record<number, StageRecord>;

const STAGE_PAR_SECONDS: Record<number, number> = {
  1: 42,
  2: 58,
  3: 75,
  4: 85,
  5: 100,
  6: 115,
  7: 135,
  8: 95,
  9: 105,
  10: 120,
  11: 150,
  12: 80,
};

export function getStageParSeconds(stageIndex: number): number {
  return STAGE_PAR_SECONDS[stageIndex] ?? 60;
}

const STAGE_TARGET_CHAIN: Record<number, number> = {
  1: 2,
  2: 3,
  3: 3,
  4: 3,
  5: 3,
  6: 3,
  7: 4,
  8: 3,
  9: 3,
  10: 3,
  11: 1,
  12: 1,
};

export function computeResonanceRank(params: {
  stageIndex: number;
  shardsCollected: number;
  totalShards: number;
  maxChain: number;
  livesRemaining: number;
  maxLives: number;
  clearTimeSec: number;
}): {rank: ResonanceRank; scorePct: number} {
  const shardRatio =
    params.totalShards > 0
      ? Math.min(1, params.shardsCollected / params.totalShards)
      : 1;
  const heartRatio =
    params.maxLives > 0
      ? Math.min(1, params.livesRemaining / params.maxLives)
      : 1;
  const targetChain = STAGE_TARGET_CHAIN[params.stageIndex] ?? 2;
  const chainRatio = Math.min(1, params.maxChain / Math.max(1, targetChain));
  const par = STAGE_PAR_SECONDS[params.stageIndex] ?? 50;
  const timeRatio =
    params.clearTimeSec <= par
      ? 1
      : Math.max(0.25, 1 - (params.clearTimeSec - par) / (par * 1.4));

  const pct = Math.round(
    shardRatio * 35 + heartRatio * 25 + chainRatio * 20 + timeRatio * 20,
  );

  let rank: ResonanceRank = 'C';
  if (pct >= 84) rank = 'S';
  else if (pct >= 66) rank = 'A';
  else if (pct >= 48) rank = 'B';

  return {rank, scorePct: pct};
}

export function loadStageRecords(): StageRecordsMap {
  try {
    const raw = window.localStorage.getItem(slotRecordsKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StageRecord>;
    const clean: StageRecordsMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      const idx = Number(k);
      if (
        Number.isFinite(idx) &&
        v &&
        typeof v.bestRank === 'string' &&
        v.bestRank in RANK_ORDER
      ) {
        clean[idx] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveStageRecord(
  stageIndex: number,
  incoming: StageRecord,
): StageRecordsMap {
  const current = loadStageRecords();
  const prev = current[stageIndex];
  const merged: StageRecord = prev
    ? {
        bestRank:
          RANK_ORDER[incoming.bestRank] >= RANK_ORDER[prev.bestRank]
            ? incoming.bestRank
            : prev.bestRank,
        bestScore: Math.max(prev.bestScore, incoming.bestScore),
        bestTime: Math.min(prev.bestTime, incoming.bestTime),
        maxChain: Math.max(prev.maxChain, incoming.maxChain),
        bestShards: Math.max(prev.bestShards, incoming.bestShards),
        totalShards: incoming.totalShards,
      }
    : incoming;

  const updated: StageRecordsMap = {
    ...current,
    [stageIndex]: merged,
  };
  try {
    window.localStorage.setItem(
      slotRecordsKey(),
      JSON.stringify(updated),
    );
  } catch {
    // Ignore storage errors in sandboxed iframes
  }
  return updated;
}

export function getRankBadgeClasses(rank: ResonanceRank | null | undefined): string {
  switch (rank) {
    case 'S':
      return 'bg-[#2CE88A] text-[#061A15] border-[#A8FFD2] shadow-[0_0_10px_rgba(44,232,138,0.65)]';
    case 'A':
      return 'bg-[#188054] text-[#E0F7FF] border-[#2CE88A]';
    case 'B':
      return 'bg-[#5B2A9D] text-[#E0F7FF] border-[#A355F5]';
    case 'C':
      return 'bg-[#1B1438] text-[#E0F7FF] border-[#39286E]';
    default:
      return 'bg-[#090614]/80 text-[#E0F7FF]/45 border-[#39286E]/70';
  }
}

// ============================================================================
// TYPEWRITER VOICE BLIP SYNTHESIS
// ============================================================================

const LYRA_BLIP_NOTES = [659.25, 739.99, 783.99, 880.0, 987.77];

function playSpeakerVoiceBlip(speaker: DialogueSpeaker, charIndex: number): void {
  if (speaker === 'zephyrus') {
    const base = 228 + ((charIndex * 19) % 44);
    gameAudio.playTone({
      type: 'triangle',
      freq: base,
      freqTo: base * 1.07,
      dur: 0.042,
      gain: 0.045,
    });
  } else {
    const note = LYRA_BLIP_NOTES[charIndex % LYRA_BLIP_NOTES.length];
    gameAudio.playTone({
      type: 'sine',
      freq: note,
      freqTo: note * 1.02,
      dur: 0.052,
      gain: 0.038,
    });
  }
}

// ============================================================================
// DIALOGUE BOX COMPONENT (Bottom-Docked Pixel RPG Box Over Live Scene)
// ============================================================================

export interface DialogueBoxProps {
  sequence: DialogueSequence;
  onComplete: () => void;
  isPaused?: boolean;
}

export function DialogueBox({
  sequence,
  onComplete,
  isPaused = false,
}: DialogueBoxProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);

  const lineIndexRef = useRef(lineIndex);
  const charCountRef = useRef(charCount);
  const completedRef = useRef(false);
  lineIndexRef.current = lineIndex;
  charCountRef.current = charCount;

  // Reset when sequence context changes
  useEffect(() => {
    setLineIndex(0);
    setCharCount(0);
    completedRef.current = false;
  }, [sequence.context]);

  const currentLine = sequence.lines[lineIndex] ?? sequence.lines[0];
  const fullText = currentLine?.text ?? '';
  const isLineFinished = charCount >= fullText.length;

  // Typewriter character ticker
  useEffect(() => {
    if (isPaused || !currentLine || isLineFinished) return;

    const timer = window.setTimeout(() => {
      const nextCount = Math.min(fullText.length, charCount + 1);
      setCharCount(nextCount);
      const ch = fullText[nextCount - 1];
      if (ch && ch !== ' ' && nextCount % 2 === 1) {
        playSpeakerVoiceBlip(currentLine.speaker, nextCount);
      }
    }, 26);

    return () => window.clearTimeout(timer);
  }, [charCount, fullText, isLineFinished, currentLine, isPaused]);

  const finishSequence = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    gameAudio.playConfirmSelect();
    onComplete();
  }, [onComplete]);

  const handleAdvance = useCallback(() => {
    if (isPaused || completedRef.current) return;
    const idx = lineIndexRef.current;
    const line = sequence.lines[idx];
    if (!line) {
      finishSequence();
      return;
    }
    if (charCountRef.current < line.text.length) {
      setCharCount(line.text.length);
      gameAudio.playCrispClick();
    } else if (idx + 1 < sequence.lines.length) {
      setLineIndex(idx + 1);
      setCharCount(0);
      gameAudio.playCrispClick();
    } else {
      finishSequence();
    }
  }, [sequence.lines, finishSequence, isPaused]);

  // Keyboard support: Space / Enter advances; Escape / Shift skips
  useEffect(() => {
    if (isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        handleAdvance();
      } else if (
        e.code === 'Escape' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        e.preventDefault();
        e.stopPropagation();
        finishSequence();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleAdvance, finishSequence, isPaused]);

  if (!currentLine) return null;

  const isZephyrus = currentLine.speaker === 'zephyrus';
  const portraitSrc = isZephyrus
    ? 'assets/images/portrait_zephyrus.png'
    : 'assets/images/portrait_lyra.png';
  const speakerName = isZephyrus ? 'ZEPHYRUS' : 'LYRA';
  const speakerRole = isZephyrus ? 'Wind Spirit' : 'Astral Lyre';
  const isLastLine = lineIndex === sequence.lines.length - 1;

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-30 pointer-events-auto px-2 sm:px-4"
      style={{
        paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}>
      <div
        role="button"
        tabIndex={0}
        aria-label="Advance dialogue"
        onClick={handleAdvance}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleAdvance();
          }
        }}
        className={`mx-auto w-full max-w-2xl rounded-lg border-2 bg-[#120C29]/95 backdrop-blur-sm px-3 py-2.5 sm:px-4 sm:py-3 [@media(max-height:450px)]:py-2 shadow-[0_0_28px_rgba(9,6,20,0.92)] transition-colors cursor-pointer select-none ${
          isZephyrus
            ? 'border-[#2CE88A] shadow-[0_0_24px_rgba(44,232,138,0.28)]'
            : 'border-[#A355F5] shadow-[0_0_24px_rgba(163,85,245,0.32)]'
        }`}>
        <div className="flex items-start gap-2.5 sm:gap-3.5">
          {/* Active Speaker Pixel Portrait (Preserving 1:1 / native aspect via object-contain) */}
          <div
            className={`shrink-0 w-14 h-14 sm:w-20 sm:h-20 [@media(max-height:450px)]:w-12 [@media(max-height:450px)]:h-12 rounded-md border-2 p-1 flex items-center justify-center overflow-hidden ${
              isZephyrus
                ? 'border-[#2CE88A] bg-[#061A15] shadow-[inset_0_0_12px_rgba(44,232,138,0.3)]'
                : 'border-[#E0F7FF] bg-[#1A103C] shadow-[inset_0_0_12px_rgba(163,85,245,0.45)]'
            }`}>
            <img
              src={portraitSrc}
              alt={speakerName}
              draggable={false}
              style={{imageRendering: 'pixelated'}}
              className="w-full h-full object-contain"
            />
          </div>

          {/* Dialogue Content Column */}
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            {/* Speaker Header Row + Skip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-xs sm:text-sm font-bold tracking-wider ${
                    isZephyrus ? 'text-[#A8FFD2]' : 'text-[#E0F7FF]'
                  }`}
                  style={{fontFamily: THEME.displayFont}}>
                  {speakerName}
                </span>
                <span className="max-[400px]:hidden text-[10px] font-semibold text-[#A355F5] uppercase tracking-wider">
                  {speakerRole}
                </span>
                <span className="text-[10px] text-[#E0F7FF]/55 font-mono tabular-nums">
                  {lineIndex + 1}/{sequence.lines.length}
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  finishSequence();
                }}
                className="shrink-0 min-h-[32px] px-2.5 py-0.5 rounded border border-[#5B2A9D] bg-[#1B1438] hover:bg-[#5B2A9D] text-[#E0F7FF] text-[10px] sm:text-xs font-bold tracking-wider transition-colors cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                SKIP
              </button>
            </div>

            {/* Typewriter Line Text */}
            <p className="text-xs sm:text-sm [@media(max-height:450px)]:text-xs leading-snug text-[#E0F7FF] min-h-[2.6em]">
              {fullText.slice(0, charCount)}
              {!isLineFinished && (
                <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-[#2CE88A] animate-pulse" />
              )}
            </p>

            {/* Advance Cue */}
            <div className="flex items-center justify-end gap-1 text-[10px] sm:text-[11px] font-bold tracking-wider">
              {isLineFinished ? (
                <span
                  className={`flex items-center gap-1 animate-pulse ${
                    isZephyrus ? 'text-[#2CE88A]' : 'text-[#E0F7FF]'
                  }`}
                  style={{fontFamily: THEME.displayFont}}>
                  <Sparkles size={11} />
                  <span>
                    {isLastLine
                      ? sequence.context === 'victory_outro'
                        ? 'FINISH'
                        : 'BEGIN'
                      : 'NEXT'}
                  </span>
                </span>
              ) : (
                <span className="text-[#E0F7FF]/45">Tap or Space to skip line</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
