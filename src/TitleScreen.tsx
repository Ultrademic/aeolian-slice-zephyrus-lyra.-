// tslint:disable
/* eslint-disable */
import {HelpCircle, Lock, Play, RotateCw, Sparkles, Trash2, Volume2, VolumeX} from 'lucide-react';
import {FullscreenButton} from './FullscreenButton';
import React, {useRef, useState} from 'react';
import {THEME} from './constants';
import {
  getRankBadgeClasses,
  StageRecordsMap,
} from './DialogueBox';
import {LEVELS} from './levels';
import type {SlotSummary} from './save';
import {
  formatTime,
  gameAudio,
  useAutoFocus,
  useOverlayFocusNavigation,
} from './utils/helper';

export interface TitleScreenProps {
  bestScore: number;
  bestChain: number;
  stageRecords: StageRecordsMap;
  /** Save slots shown above the Continue / New Game buttons. */
  slots: SlotSummary[];
  activeSlot: number;
  slotsTick: number;
  onChooseSlot: (slot: number) => void;
  onDeleteSlot: (slot: number) => void;
  isMusicMuted: boolean;
  isSfxMuted: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  musicVolume: number;
  onMusicVolume: (v: number) => void;
  /** True when a save with real progress exists (shows Continue + New Game). */
  hasSave: boolean;
  /** Furthest stage reached; later stages stay locked. */
  maxStage: number;
  /** Stage that Continue will start on. */
  continueStage: number;
  onNewGame: () => void;
  onContinue: () => void;
  onSelectStage: (stageIndex: number) => void;
  onOpenControls: () => void;
  isSubModalOpen: boolean;
}

const AMBIENT_MOTES = [
  {left: '8%', top: '18%', size: 4, color: '#2CE88A', delay: '0s', dur: '5.5s'},
  {left: '18%', top: '62%', size: 3, color: '#E0F7FF', delay: '1.1s', dur: '4.8s'},
  {left: '27%', top: '32%', size: 5, color: '#A8FFD2', delay: '0.6s', dur: '6.2s'},
  {left: '41%', top: '14%', size: 3, color: '#A355F5', delay: '2.0s', dur: '5.1s'},
  {left: '56%', top: '26%', size: 4, color: '#E0F7FF', delay: '0.3s', dur: '4.4s'},
  {left: '72%', top: '19%', size: 5, color: '#2CE88A', delay: '1.7s', dur: '5.8s'},
  {left: '83%', top: '44%', size: 4, color: '#A355F5', delay: '0.8s', dur: '4.9s'},
  {left: '91%', top: '24%', size: 3, color: '#A8FFD2', delay: '2.4s', dur: '6.0s'},
  {left: '64%', top: '68%', size: 4, color: '#2CE88A', delay: '1.4s', dur: '5.3s'},
  {left: '34%', top: '76%', size: 3, color: '#E0F7FF', delay: '0.9s', dur: '4.6s'},
];

export function TitleScreen({
  bestScore,
  bestChain,
  stageRecords,
  slots,
  activeSlot,
  onChooseSlot,
  onDeleteSlot,
  isMusicMuted,
  isSfxMuted,
  onToggleMusic,
  onToggleSfx,
  musicVolume,
  onMusicVolume,
  hasSave,
  maxStage,
  continueStage,
  onNewGame,
  onContinue,
  onSelectStage,
  onOpenControls,
  isSubModalOpen,
}: TitleScreenProps) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const startBtnRef = useAutoFocus<HTMLButtonElement>(!isSubModalOpen);
  useOverlayFocusNavigation(containerRef, !isSubModalOpen);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Lyra and Zephyrus Title Screen"
      data-overlay-container=""
      data-playground-modal="true"
      className="app-viewport z-40 overflow-y-auto touch-auto bg-[#090614]">
      {/* Full-Bleed Pixel-Art Sanctuary Backdrop (object-cover preserves 16:9 native ratio without stretching) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <img
          src="assets/images/title_sanctuary_bg.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="w-full h-full object-cover object-center opacity-85"
        />
        {/* Atmospheric Void Vignette & Legibility Scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 38%, rgba(9,6,20,0.32) 0%, rgba(9,6,20,0.72) 68%, rgba(9,6,20,0.92) 100%)',
          }}
        />
        {/* Subtle Animated Starlight & Emerald Wind Motes */}
        {AMBIENT_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="absolute block"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              backgroundColor: m.color,
              boxShadow: `0 0 ${m.size * 2}px ${m.color}`,
              animation: `lzTitleFloat ${m.dur} ease-in-out ${m.delay} infinite`,
            }}
          />
        ))}
        {/* Subtle Horizontal Wind Streak Accent */}
        <div
          className="absolute inset-x-0 top-[46%] h-[2px] opacity-35"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, #2CE88A 28%, #E0F7FF 52%, #A355F5 76%, transparent 100%)',
            animation: 'lzWindSweep 7s linear infinite',
          }}
        />
      </div>

      {/* Decoupled Scroll Spacer */}
      <div className="relative z-10 min-h-full flex flex-col items-center p-4 [@media(max-height:450px)]:p-2">
        <div className="m-auto w-full max-w-xl max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#120C29]/82 backdrop-blur-sm border-2 border-[#5B2A9D] rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_48px_rgba(9,6,20,0.9)]">
          {/* Unboxed Typographic Kicker */}
          <div className="[@media(max-height:450px)]:hidden flex items-center gap-2 text-[11px] font-semibold text-[#A8FFD2] tracking-[0.2em] uppercase">
            <Sparkles size={13} className="text-[#A355F5]" />
            <span>Chapter 1 &middot; Astral Sanctuary</span>
            <Sparkles size={13} className="text-[#2CE88A]" />
          </div>

          {/* Stylized Title Lockup */}
          <div className="flex flex-col items-center gap-1 [@media(max-height:450px)]:gap-0.5 text-center">
            <h1
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight tracking-wide text-[#A8FFD2] drop-shadow-[0_3px_0_#061A15]"
              style={{
                fontFamily: THEME.displayFont,
                textShadow:
                  '0 3px 0 #061A15, 0 0 18px rgba(44,232,138,0.45)',
              }}>
              LYRA{' '}
              <span className="text-[#A355F5] drop-shadow-[0_2px_0_#1A103C]">
                &amp;
              </span>{' '}
              ZEPHYRUS
            </h1>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/90 max-w-md line-clamp-2 [@media(max-height:450px)]:hidden">
              Cast starlight soundwaves, materialize ghost bridges, and chain Lydian Aeolian Surges across the ruins.
            </p>
          </div>

          {/* Save slots: pick one, see how far it got, erase with a confirm */}
          <div className="w-full grid grid-cols-3 gap-1.5" role="group" aria-label="Save slots">
            {slots.map((sl) => {
              const active = sl.slot === activeSlot;
              return (
                <div
                  key={sl.slot}
                  className={`relative rounded-lg border min-h-[48px] ${
                    active ? 'border-[#2CE88A] bg-[#188054]/30' : 'border-[#39286E] bg-[#1B1438]/90'
                  }`}>
                  <button
                    type="button"
                    data-testid={`slot-${sl.slot}`}
                    aria-pressed={active}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      onChooseSlot(sl.slot);
                    }}
                    className="w-full h-full px-1.5 py-1 text-left flex flex-col justify-center cursor-pointer">
                    <span
                      className={`text-[10px] sm:text-xs font-bold ${active ? 'text-[#A8FFD2]' : 'text-[#A355F5]'}`}
                      style={{fontFamily: THEME.displayFont}}>
                      SLOT {sl.slot}
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#E0F7FF]/85 leading-tight tabular-nums">
                      {sl.empty ? 'Empty' : `Stage ${sl.stage}/${LEVELS.length}`}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-[#E0F7FF]/55 leading-tight tabular-nums">
                      {sl.empty ? 'New journey' : `${formatTime(sl.playSeconds)} played`}
                    </span>
                  </button>
                  {!sl.empty && (
                    <button
                      type="button"
                      aria-label={`Erase slot ${sl.slot}`}
                      data-testid={`erase-slot-${sl.slot}`}
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setConfirmDelete(sl.slot);
                      }}
                      className="absolute top-0.5 right-0.5 p-1 rounded text-[#E0F7FF]/50 hover:text-[#FF4F93] cursor-pointer">
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Primary CTA Row (Always ABOVE Stage Select & secondary controls) */}
          <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
            {hasSave ? (
              <>
                <button
                  ref={startBtnRef}
                  type="button"
                  autoFocus
                  data-testid="start-button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    onContinue();
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors shadow-[0_0_20px_rgba(44,232,138,0.5)] cursor-pointer"
                  style={{fontFamily: THEME.displayFont}}>
                  <Play size={18} />
                  <span>CONTINUE &middot; STAGE {continueStage}</span>
                </button>
                <button
                  type="button"
                  data-testid="new-game-button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setConfirmNew(true);
                  }}
                  className="w-full min-h-[48px] px-4 py-2 rounded-lg bg-[#1B1438] hover:bg-[#541236] text-[#E0F7FF] border border-[#A355F5] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  style={{fontFamily: THEME.displayFont}}>
                  <RotateCw size={15} />
                  <span>NEW GAME</span>
                </button>
              </>
            ) : (
              <button
                ref={startBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  onNewGame();
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors shadow-[0_0_20px_rgba(44,232,138,0.5)] cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                <Play size={18} />
                <span>BEGIN JOURNEY</span>
              </button>
            )}

            <div className="w-full grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  onOpenControls();
                }}
                className="min-h-[48px] px-2 py-2 rounded-lg bg-[#1B1438] hover:bg-[#5B2A9D] text-[#E0F7FF] border border-[#A355F5] font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                <HelpCircle size={15} />
                <span>HOW TO</span>
              </button>

              <button
                type="button"
                aria-label={isMusicMuted ? 'Unmute Music' : 'Mute Music'}
                onClick={() => {
                  gameAudio.playCrispClick();
                  onToggleMusic();
                }}
                className="min-h-[48px] px-2 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer">
                {isMusicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>BGM</span>
              </button>

              <FullscreenButton />

              <button
                type="button"
                aria-label={isSfxMuted ? 'Unmute SFX' : 'Mute SFX'}
                onClick={onToggleSfx}
                className="min-h-[48px] px-2 py-2 rounded-lg bg-[#1B1438] hover:bg-[#39286E] text-[#E0F7FF] border border-[#39286E] font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer">
                {isSfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>SFX</span>
              </button>
            </div>
          </div>

          <label className="w-full flex items-center gap-2 text-[10px] sm:text-xs text-[#E0F7FF]/75 px-0.5 [@media(max-height:450px)]:hidden">
            <Volume2 size={13} className="text-[#A8FFD2] shrink-0" />
            <span className="shrink-0">Music volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={musicVolume}
              aria-label="Music volume"
              onChange={(e) => onMusicVolume(Number(e.target.value))}
              className="w-full accent-[#2CE88A]"
            />
          </label>

          {/* Compact Stage Selector Strip with Saved Best Rank & Records */}
          <div className="w-full flex flex-col gap-1.5 pt-1 border-t border-[#39286E]/80">
            <div className="flex items-center justify-between text-[10px] sm:text-xs text-[#E0F7FF]/75 px-0.5 gap-2">
              <span
                className="uppercase tracking-wider text-[#A8FFD2] flex items-center gap-2"
                style={{fontFamily: THEME.displayFont}}>
                <span>STAGE SELECT</span>
                <span className="text-[10px] text-[#E0F7FF]/60 font-sans font-normal tabular-nums">
                  {Object.keys(stageRecords).length}/{LEVELS.length} cleared &middot;{' '}
                  {Object.values(stageRecords).filter((r) => r.bestRank === 'S').length} S
                </span>
              </span>
              <span className="max-[400px]:hidden text-[#E0F7FF]/65 tabular-nums">
                Best: <strong className="text-[#A8FFD2]">{bestScore}</strong> &bull; Chain:{' '}
                <strong className="text-[#A355F5]">x{bestChain}</strong>
              </span>
            </div>

            <div className="w-full grid grid-cols-4 [@media(max-height:450px)]:grid-cols-6 gap-1.5 sm:gap-2">
              {LEVELS.map((lvl) => {
                const rec = stageRecords[lvl.index];
                const locked = lvl.index > maxStage;
                return (
                  <button
                    key={lvl.index}
                    type="button"
                    disabled={locked}
                    aria-label={locked ? `Stage ${lvl.index} locked` : `Play stage ${lvl.index}: ${lvl.name}`}
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      onSelectStage(lvl.index);
                    }}
                    className={`min-h-[48px] p-2 [@media(max-height:450px)]:p-1.5 rounded-lg border text-left flex flex-col justify-between gap-1 transition-colors ${
                      locked
                        ? 'bg-[#120C29]/70 border-[#241a45] opacity-55 cursor-not-allowed'
                        : 'bg-[#1B1438]/90 hover:bg-[#2A1D56] border-[#39286E] hover:border-[#2CE88A] cursor-pointer'
                    }`}>
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className="text-[10px] sm:text-xs font-bold text-[#A355F5] tabular-nums"
                        style={{fontFamily: THEME.displayFont}}>
                        {String(lvl.index).padStart(2, '0')}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-bold leading-none ${getRankBadgeClasses(
                          rec?.bestRank,
                        )}`}
                        style={{fontFamily: THEME.displayFont}}>
                        {locked ? <Lock size={9} /> : rec?.bestRank ?? '--'}
                      </span>
                    </div>
                    <div className="text-[10px] sm:text-xs font-bold text-[#E0F7FF] leading-tight truncate w-full">
                      {lvl.name}
                    </div>
                    <div className="[@media(max-height:450px)]:hidden text-[9px] sm:text-[10px] text-[#E0F7FF]/65 truncate w-full tabular-nums">
                      {locked
                        ? 'Locked'
                        : rec
                          ? `${formatTime(rec.bestTime)} · x${rec.maxChain}`
                          : 'Uncharted'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {confirmDelete !== null && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Erase this save slot?"
          data-playground-modal="true"
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#090614]/80 p-4">
          <div className="w-full max-w-sm flex flex-col gap-3 bg-[#120C29] border-2 border-[#A355F5] rounded-xl p-5 shadow-[0_0_40px_rgba(0,0,0,0.9)]">
            <h2
              className="text-lg font-bold text-[#FF4F93] text-center"
              style={{fontFamily: THEME.displayFont}}>
              ERASE SLOT {confirmDelete}?
            </h2>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/90 text-center">
              This deletes that slot&apos;s progress, abilities, best times and ranks. It cannot be undone.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                autoFocus
                data-pad-back=""
                data-testid="keep-slot-button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setConfirmDelete(null);
                }}
                className="min-h-[48px] px-4 py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-sm cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                KEEP IT
              </button>
              <button
                type="button"
                data-testid="confirm-erase-slot-button"
                onClick={() => {
                  const n = confirmDelete;
                  setConfirmDelete(null);
                  gameAudio.playConfirmSelect();
                  onDeleteSlot(n);
                }}
                className="min-h-[48px] px-4 py-2 rounded-lg bg-[#1B1438] hover:bg-[#541236] text-[#E0F7FF] border border-[#541236] font-bold text-sm cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                YES, ERASE
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmNew && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Start a new game?"
          data-playground-modal="true"
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#090614]/80 p-4">
          <div className="w-full max-w-sm flex flex-col gap-3 bg-[#120C29] border-2 border-[#A355F5] rounded-xl p-5 shadow-[0_0_40px_rgba(0,0,0,0.9)]">
            <h2
              className="text-lg font-bold text-[#A8FFD2] text-center"
              style={{fontFamily: THEME.displayFont}}>
              START OVER?
            </h2>
            <p className="text-xs sm:text-sm text-[#E0F7FF]/90 text-center">
              A new game erases your saved progress (the stage you reached and Lyra&apos;s unlocked abilities).
              Your best times and ranks are kept.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                autoFocus
                data-pad-back=""
                data-testid="keep-save-button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setConfirmNew(false);
                }}
                className="min-h-[48px] px-4 py-2 rounded-lg bg-[#2CE88A] hover:bg-[#A8FFD2] text-[#061A15] font-bold text-sm cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                KEEP MY SAVE
              </button>
              <button
                type="button"
                data-testid="confirm-new-game-button"
                onClick={() => {
                  setConfirmNew(false);
                  gameAudio.playConfirmSelect();
                  onNewGame();
                }}
                className="min-h-[48px] px-4 py-2 rounded-lg bg-[#1B1438] hover:bg-[#541236] text-[#E0F7FF] border border-[#541236] font-bold text-sm cursor-pointer"
                style={{fontFamily: THEME.displayFont}}>
                YES, NEW GAME
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
