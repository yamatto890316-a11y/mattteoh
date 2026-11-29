import { ArrowRight, Coins, Home, Play, RotateCcw } from 'lucide-react';
import {
  MatchResult,
  ScreenState,
  SkillId,
  StatAllocation,
  TowerProgress,
  UpgradeLevels,
} from '../game/types';
import { TowerProgressionPanel } from './TowerProgressionPanel';

interface MatchEndOverlayProps {
  screen: ScreenState;
  result: MatchResult | null;
  towerProgress: TowerProgress;
  onResume: () => void;
  onPlayAgain: () => void;
  onNextTowerFloor: () => void;
  onReturnToMenu: () => void;
  onAllocateStat: (stat: keyof StatAllocation) => void;
  onUnlockSkill: (skillId: SkillId) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onTrainStatPoint: () => void;
  onTrainSkillPoint: () => void;
}

export function MatchEndOverlay({
  screen,
  result,
  towerProgress,
  onResume,
  onPlayAgain,
  onNextTowerFloor,
  onReturnToMenu,
  onAllocateStat,
  onUnlockSkill,
  onBuyUpgrade,
  onTrainStatPoint,
  onTrainSkillPoint,
}: MatchEndOverlayProps) {
  if (screen === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0b1222] p-6 text-center shadow-2xl">
          <h2 className="font-display text-3xl font-bold text-white">Match Paused</h2>
          <p className="mt-1 text-xs text-slate-400">
            Press Esc or Resume to return to the arena.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="btn-tactical-primary flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.3)] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Match
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="btn-tactical flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:border-cyan-400/60 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Match
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="btn-tactical flex items-center justify-center gap-2 rounded-lg border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-900 hover:border-slate-600 cursor-pointer"
            >
              <Home className="h-4 w-4" />
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if ((screen !== 'MATCH_OVER' && screen !== 'TOWER_CLEAR') || !result) {
    return null;
  }

  const playerWon = result.winner === 'player';
  const isTower = result.mode === 'tower';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 backdrop-blur-[3px] p-4 overflow-y-auto custom-scroll">
      <div className="w-full max-w-3xl rounded-xl border border-slate-700/90 bg-[#0b1222] p-5 sm:p-6 shadow-2xl my-auto">
        {/* Result Heading */}
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div>
            <div className="text-xs font-medium text-slate-400">
              {isTower
                ? `Endless Tower · Floor ${result.towerFloor}`
                : `Quick 1v1 Duel · Final Score ${result.playerRoundsWon} - ${result.botRoundsWon}`}
            </div>
            <h2
              className={`font-display text-4xl sm:text-5xl font-extrabold tracking-wide leading-tight ${
                playerWon ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {playerWon
                ? isTower
                  ? `Floor ${result.towerFloor} Cleared`
                  : 'Victory'
                : 'Defeated'}
            </h2>
          </div>

          {isTower && (
            <div className="flex flex-wrap items-center gap-3 text-right font-mono-num">
              {result.statPointsEarned > 0 && (
                <div className="text-xs sm:text-sm font-bold text-cyan-300">
                  +{result.statPointsEarned} Stat Pts
                </div>
              )}
              {result.skillPointsEarned > 0 && (
                <div className="text-xs sm:text-sm font-bold text-fuchsia-300">
                  +{result.skillPointsEarned} Skill Pt
                </div>
              )}
              <div className="flex items-center gap-1 text-sm sm:text-base font-bold text-amber-300">
                <Coins className="h-4 w-4" />+{result.coinsEarned}
              </div>
            </div>
          )}
        </div>

        {/* Combat Summary Metrics */}
        <div className="mt-3.5 grid grid-cols-3 gap-3 border-b border-slate-800 pb-3.5">
          <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-3.5 py-2">
            <div className="text-[11px] text-slate-400">Max Combo</div>
            <div className="mt-0.5 font-mono-num text-lg sm:text-xl font-bold text-white">
              {result.maxCombo} Hits
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-3.5 py-2">
            <div className="text-[11px] text-slate-400">Damage Dealt</div>
            <div className="mt-0.5 font-mono-num text-lg sm:text-xl font-bold text-cyan-300">
              {result.damageDealt}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-3.5 py-2">
            <div className="text-[11px] text-slate-400">Ultimates Used</div>
            <div className="mt-0.5 font-mono-num text-lg sm:text-xl font-bold text-amber-300">
              {result.ultimatesUsed}
            </div>
          </div>
        </div>

        {/* Endless Tower Between-Floors Stat Points, Skills & Upgrade Panel */}
        {isTower && (
          <div className="mt-4">
            <TowerProgressionPanel
              towerProgress={towerProgress}
              onAllocateStat={onAllocateStat}
              onUnlockSkill={onUnlockSkill}
              onBuyUpgrade={onBuyUpgrade}
              onTrainStatPoint={onTrainStatPoint}
              onTrainSkillPoint={onTrainSkillPoint}
              compact
            />
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onReturnToMenu}
            className="btn-tactical flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:border-cyan-400/60 whitespace-nowrap cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>

          {isTower && playerWon ? (
            <button
              type="button"
              onClick={onNextTowerFloor}
              className="btn-tactical-primary flex items-center gap-1.5 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.32)] whitespace-nowrap cursor-pointer"
            >
              Next Floor (Floor {result.towerFloor + 1})
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className="btn-tactical-primary flex items-center gap-1.5 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.32)] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
