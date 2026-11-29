import { ArrowLeft, ArrowRight, ArrowUp, Flame, Radio, Shield, Swords, Zap } from 'lucide-react';
import { HudSnapshot, InputState } from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  onInputChange: (key: keyof InputState, pressed: boolean) => void;
}

export function TouchControls({ hud, onInputChange }: TouchControlsProps) {
  const ultReady = hud.playerEnergy >= hud.playerMaxEnergy;
  const dashPct = Math.round(Math.max(0, Math.min(1, hud.playerDashReady)) * 100);
  const blastPct = Math.round(Math.max(0, Math.min(1, hud.playerBlastReady)) * 100);
  const novaPct = Math.round(Math.max(0, Math.min(1, hud.playerNovaReady)) * 100);

  const bindPointer = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onInputChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onInputChange(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onInputChange(key, false);
    },
  });

  return (
    <div className="w-full bg-[#070b15]/95 border-t border-slate-800/90 px-3 sm:px-6 py-2.5 sm:py-3">
      <div className="mx-auto max-w-[1280px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Left Movement & Defense Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-label="Move Left"
            {...bindPointer('left')}
            className="touch-btn btn-tactical-touch flex h-12 w-12 sm:h-13 sm:w-14 flex-col items-center justify-center rounded-lg bg-slate-900 border border-slate-700/90 text-slate-100 hover:border-cyan-400/70 active:bg-cyan-500/25 active:border-cyan-300 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-[10px] font-mono-num text-slate-400 leading-none mt-0.5">A</span>
          </button>

          <button
            type="button"
            aria-label="Move Right"
            {...bindPointer('right')}
            className="touch-btn btn-tactical-touch flex h-12 w-12 sm:h-13 sm:w-14 flex-col items-center justify-center rounded-lg bg-slate-900 border border-slate-700/90 text-slate-100 hover:border-cyan-400/70 active:bg-cyan-500/25 active:border-cyan-300 cursor-pointer"
          >
            <ArrowRight className="h-5 w-5" />
            <span className="text-[10px] font-mono-num text-slate-400 leading-none mt-0.5">D</span>
          </button>

          <button
            type="button"
            aria-label="Jump"
            {...bindPointer('up')}
            className="touch-btn btn-tactical-touch flex h-12 w-12 sm:h-13 sm:w-14 flex-col items-center justify-center rounded-lg bg-slate-900 border border-slate-700/90 text-slate-100 hover:border-cyan-400/70 active:bg-cyan-500/25 active:border-cyan-300 cursor-pointer"
          >
            <ArrowUp className="h-5 w-5" />
            <span className="text-[10px] font-mono-num text-slate-400 leading-none mt-0.5">W</span>
          </button>

          <button
            type="button"
            aria-label="Block Shield"
            {...bindPointer('down')}
            className={`touch-btn btn-tactical-touch flex h-12 w-13 sm:h-13 sm:w-16 flex-col items-center justify-center rounded-lg border cursor-pointer ${
              hud.playerCounterReady
                ? 'bg-violet-950/60 border-fuchsia-500/70 text-fuchsia-200 hover:border-fuchsia-400 active:bg-fuchsia-500/30'
                : 'bg-slate-900 border-slate-700/90 text-slate-100 hover:border-cyan-400/70 active:bg-cyan-500/25 active:border-cyan-300'
            }`}
          >
            <Shield className="h-4 w-4" />
            <span className="text-[10px] font-medium leading-none mt-1 whitespace-nowrap">
              {hud.playerClass === 'shadow' && hud.playerCounterReady ? 'Counter S' : 'Shield S'}
            </span>
          </button>
        </div>

        {/* Center subtle desktop key hint */}
        <div className="hidden xl:flex items-center gap-3 text-xs text-slate-400 whitespace-nowrap">
          <span>Wall-Hang: Hold into wall</span>
          <span aria-hidden="true">·</span>
          <span>Drop Platform: S + W</span>
          <span aria-hidden="true">·</span>
          {hud.playerNovaUnlocked ? (
            <span className="text-fuchsia-300">Nova Reflect: O</span>
          ) : (
            <span>Ult: I</span>
          )}
        </div>

        {/* Right Combat & Superpower Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-label="Melee Combo"
            {...bindPointer('melee')}
            className="touch-btn btn-tactical-touch flex h-12 px-3 sm:h-13 sm:px-3.5 flex-col items-center justify-center rounded-lg bg-cyan-950/70 border border-cyan-500/70 text-cyan-100 hover:border-cyan-300 active:bg-cyan-500/35 cursor-pointer"
          >
            <Swords className="h-4 w-4 text-cyan-300" />
            <span className="text-[10px] font-semibold leading-none mt-1 whitespace-nowrap">
              Combo J
            </span>
          </button>

          <button
            type="button"
            aria-label="Energy Blast"
            {...bindPointer('blast')}
            className="touch-btn btn-tactical-touch relative overflow-hidden flex h-12 px-3 sm:h-13 sm:px-3.5 flex-col items-center justify-center rounded-lg bg-slate-900 border border-sky-500/60 text-sky-100 hover:border-sky-300 active:bg-sky-500/30 cursor-pointer"
          >
            {blastPct < 100 && (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-sky-500/20"
                style={{ height: `${blastPct}%` }}
              />
            )}
            <Flame className="relative h-4 w-4 text-sky-300" />
            <span className="relative text-[10px] font-semibold leading-none mt-1 whitespace-nowrap">
              Blast K
            </span>
          </button>

          <button
            type="button"
            aria-label="Teleport Dash"
            {...bindPointer('dash')}
            className="touch-btn btn-tactical-touch relative overflow-hidden flex h-12 px-3 sm:h-13 sm:px-3.5 flex-col items-center justify-center rounded-lg bg-slate-900 border border-indigo-500/60 text-indigo-100 hover:border-indigo-300 active:bg-indigo-500/30 cursor-pointer"
          >
            {dashPct < 100 && (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-indigo-500/25"
                style={{ height: `${dashPct}%` }}
              />
            )}
            <Zap className="relative h-4 w-4 text-indigo-300" />
            <span className="relative text-[10px] font-semibold leading-none mt-1 whitespace-nowrap">
              Dash L
            </span>
          </button>

          {/* Learned Active Skill: Shockwave Nova (Key O) */}
          {hud.playerNovaUnlocked && (
            <button
              type="button"
              aria-label="Shockwave Nova"
              {...bindPointer('skill')}
              className="touch-btn btn-tactical-touch relative overflow-hidden flex h-12 px-3 sm:h-13 sm:px-3.5 flex-col items-center justify-center rounded-lg bg-fuchsia-950/60 border border-fuchsia-400/70 text-fuchsia-100 hover:border-fuchsia-300 active:bg-fuchsia-500/35 cursor-pointer"
            >
              {novaPct < 100 && (
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-fuchsia-500/25"
                  style={{ height: `${novaPct}%` }}
                />
              )}
              <Radio className="relative h-4 w-4 text-fuchsia-300" />
              <span className="relative text-[10px] font-semibold leading-none mt-1 whitespace-nowrap">
                Nova O
              </span>
            </button>
          )}

          <button
            type="button"
            aria-label="Ultimate Power"
            {...bindPointer('ultimate')}
            disabled={!ultReady}
            className={`touch-btn btn-tactical-amber flex h-12 px-3.5 sm:h-13 sm:px-4 flex-col items-center justify-center rounded-lg border cursor-pointer ${
              ultReady
                ? 'bg-amber-500/25 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.4)] hover:bg-amber-500/35'
                : 'bg-slate-900/70 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="font-display text-sm font-bold leading-none">
              {ultReady ? 'ULTIMATE' : `${hud.playerEnergy}%`}
            </span>
            <span className="text-[10px] font-mono-num leading-none mt-1 whitespace-nowrap">
              Key I
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
