import { useState } from 'react';
import {
  BookOpen,
  Coins,
  HelpCircle,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ARENA_LAYOUTS,
  ARENA_LIST,
  CLASS_LIST,
  CLASS_SPECS,
  DIFFICULTY_SPECS,
  getTowerFloorConfig,
} from '../game/constants';
import {
  ArenaId,
  Difficulty,
  GameMode,
  PowerClass,
  SkillId,
  StatAllocation,
  TowerProgress,
  UpgradeLevels,
} from '../game/types';
import { ClassEmblem } from './ClassEmblem';
import { TowerProgressionPanel } from './TowerProgressionPanel';

interface MenuOverlayProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  playerClass: PowerClass;
  onPlayerClassChange: (cls: PowerClass) => void;
  difficulty: Difficulty;
  onDifficultyChange: (diff: Difficulty) => void;
  selectedArena: ArenaId | 'random';
  onArenaChange: (arena: ArenaId | 'random') => void;
  towerProgress: TowerProgress;
  onAllocateStat: (stat: keyof StatAllocation) => void;
  onUnlockSkill: (skillId: SkillId) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onTrainStatPoint: () => void;
  onTrainSkillPoint: () => void;
  onResetTowerFloor: () => void;
  onStartMatch: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function MenuOverlay({
  mode,
  onModeChange,
  playerClass,
  onPlayerClassChange,
  difficulty,
  onDifficultyChange,
  selectedArena,
  onArenaChange,
  towerProgress,
  onAllocateStat,
  onUnlockSkill,
  onBuyUpgrade,
  onTrainStatPoint,
  onTrainSkillPoint,
  onResetTowerFloor,
  onStartMatch,
  muted,
  onToggleMute,
}: MenuOverlayProps) {
  const [showControls, setShowControls] = useState(false);
  const [showProgression, setShowProgression] = useState(false);

  const selectedSpec = CLASS_SPECS[playerClass];
  const floorCfg = getTowerFloorConfig(towerProgress.currentFloor);
  const nextArena = ARENA_LAYOUTS[floorCfg.arenaId];
  const unspentTotal = towerProgress.statPoints + towerProgress.skillPoints;

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[#060913]/82 backdrop-blur-[3px] overflow-y-auto custom-scroll">
      <div className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-between px-4 sm:px-8 py-5 sm:py-6 gap-4">
        {/* Top Row: Title & Utility Actions */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-3.5">
          <div className="min-w-0">
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-wide text-white leading-none">
              Stickman Aether Clash
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Vertical Arena Combat · Wall-Hang &amp; Obstacles · Endless Tower Stats &amp; Skills
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowControls(true)}
              className="btn-tactical flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-cyan-400/70 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Controls
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="btn-tactical flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-cyan-400/70 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  Muted
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
                  Sound On
                </>
              )}
            </button>
          </div>
        </header>

        {/* Mode Selector & Main Configuration Grid */}
        <div className="flex flex-col gap-4">
          {/* Mode Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-slate-900/90 p-1 border border-slate-800 gap-1">
              <button
                type="button"
                onClick={() => onModeChange('duel')}
                className={`btn-tactical rounded-md px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'duel'
                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                Quick 1v1 Duel
              </button>
              <button
                type="button"
                onClick={() => onModeChange('tower')}
                className={`btn-tactical rounded-md px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                  mode === 'tower'
                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                Endless Tower
              </button>
            </div>

            {mode === 'tower' ? (
              <div className="flex flex-wrap items-center gap-3.5 text-xs sm:text-sm text-slate-300">
                <span className="font-mono-num font-semibold text-cyan-300">
                  {towerProgress.statPoints} Stat Pts
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono-num font-semibold text-fuchsia-300">
                  {towerProgress.skillPoints} Skill Pts
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="flex items-center gap-1 font-mono-num font-semibold text-amber-300">
                  <Coins className="h-4 w-4" />
                  {towerProgress.coins}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="flex items-center gap-1 font-mono-num">
                  <Trophy className="h-4 w-4 text-cyan-400" />
                  Best Floor {towerProgress.highestFloor}
                </span>
                <button
                  type="button"
                  onClick={() => setShowProgression(true)}
                  className="btn-tactical-amber flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 hover:border-amber-300 whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Stats &amp; Skills
                  {unspentTotal > 0 && (
                    <span className="font-mono-num text-amber-300 font-bold">
                      ({unspentTotal})
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <div className="text-xs sm:text-sm text-slate-400">
                Best of 3 Rounds · Wall-Hang &amp; Multi-Tier Arenas Enabled
              </div>
            )}
          </div>

          {/* 3 Fighter Power Styles */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-200">Select Power Style</h2>
              <span className="text-xs text-slate-400">
                Active: {selectedSpec.name} — {selectedSpec.title}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {CLASS_LIST.map((cls) => {
                const spec = CLASS_SPECS[cls];
                const isSelected = playerClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => onPlayerClassChange(cls)}
                    className={`btn-tactical-card group flex flex-col text-left rounded-xl p-4 border cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                        : 'bg-slate-950/75 border-slate-800 hover:border-cyan-500/50 hover:bg-slate-900/85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <ClassEmblem powerClass={cls} className="h-9 w-9 shrink-0" />
                        <div>
                          <div className="font-display text-xl font-bold text-white leading-tight">
                            {spec.name}
                          </div>
                          <div className="text-xs text-slate-400">{spec.title}</div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          isSelected ? 'text-cyan-300' : 'text-slate-500'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Pick'}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                      {spec.summary}
                    </p>

                    <div className="mt-3 space-y-1 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-300">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">J · Combo</span>
                        <span className="text-right font-medium text-slate-200 truncate">
                          {spec.moves.melee}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">K · Blast</span>
                        <span className="text-right font-medium text-slate-200 truncate">
                          {spec.moves.blast}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">L · Dash</span>
                        <span className="text-right font-medium text-slate-200 truncate">
                          {spec.moves.dash}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">I · Ultimate</span>
                        <span className="text-right font-medium text-amber-300 truncate">
                          {spec.moves.ultimate}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/70">
                      {(
                        [
                          ['Speed', spec.stats.speed],
                          ['Power', spec.stats.power],
                          ['Control', spec.stats.control],
                        ] as const
                      ).map(([label, val]) => (
                        <div key={label}>
                          <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                            <span>{label}</span>
                            <span className="font-mono-num text-slate-300">{val}/5</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(val / 5) * 100}%`,
                                backgroundColor: spec.accentHex,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Config Row: Duel (Difficulty + Arena) OR Tower Next Floor */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-4 border-t border-slate-800/80 pt-3.5">
            {mode === 'duel' ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300 mr-1">Bot AI:</span>
                  {(['rookie', 'challenger', 'boss'] as Difficulty[]).map((diff) => {
                    const dSpec = DIFFICULTY_SPECS[diff];
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => onDifficultyChange(diff)}
                        className={`${
                          diff === 'boss' ? 'btn-tactical-rose' : 'btn-tactical'
                        } rounded-lg px-3 py-1.5 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                          active
                            ? diff === 'boss'
                              ? 'bg-rose-500/20 border-rose-400 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.28)]'
                              : 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.25)]'
                            : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600'
                        }`}
                      >
                        {dSpec.label}
                      </button>
                    );
                  })}
                  <span className="text-xs text-slate-400 ml-1 hidden sm:inline">
                    {DIFFICULTY_SPECS[difficulty].summary}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300 mr-1">Arena:</span>
                  <button
                    type="button"
                    onClick={() => onArenaChange('random')}
                    className={`btn-tactical rounded-lg px-3 py-1.5 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                      selectedArena === 'random'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600'
                    }`}
                  >
                    Random
                  </button>
                  {ARENA_LIST.map((aId) => {
                    const layout = ARENA_LAYOUTS[aId];
                    const active = selectedArena === aId;
                    return (
                      <button
                        key={aId}
                        type="button"
                        onClick={() => onArenaChange(aId)}
                        className={`btn-tactical rounded-lg px-3 py-1.5 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600'
                        }`}
                      >
                        {layout.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <div className="text-xs text-slate-400">
                    Next Encounter · {nextArena.name} ({nextArena.subtitle})
                  </div>
                  <div className="font-display text-xl font-bold text-rose-300">
                    {floorCfg.botName}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    Clear Rewards: +{floorCfg.statPointsReward} Stat Pts · +{floorCfg.skillPointsReward} Skill Pt · +{floorCfg.coinReward} Coins
                  </div>
                </div>
                {towerProgress.currentFloor > 1 && (
                  <button
                    type="button"
                    onClick={onResetTowerFloor}
                    className="btn-tactical flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 hover:border-cyan-400/60 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restart Floor 1
                  </button>
                )}
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onStartMatch}
              className="btn-tactical-primary flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-7 py-3.5 text-sm sm:text-base font-bold text-slate-950 hover:bg-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.35)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {mode === 'duel' ? 'Start Match' : `Fight Floor ${towerProgress.currentFloor}`}
            </button>
          </div>
        </div>
      </div>

      {/* Controls Reference Modal */}
      {showControls && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0b1222] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-2xl font-bold text-white">Combat &amp; Parkour Controls</h3>
              <button
                type="button"
                onClick={() => setShowControls(false)}
                aria-label="Close controls"
                className="btn-tactical rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              {[
                ['A / D or Left / Right', 'Move & hold into side walls or pillars while airborne to Wall-Hang'],
                ['W or Up Arrow', 'Jump, Double-Jump (Triple-Jump with Sky Strider), or Wall-Jump off walls'],
                ['S + W (on platform)', 'Drop cleanly down through an elevated platform'],
                ['S or Down Arrow', 'Block Shield (Shadow Void: timed Counter-Shield)'],
                ['J', '4-Hit Melee Combo · Air Solar: Meteor Slam · On Wall: Wall-Kick Ambush'],
                ['K', 'Class Energy Blast Projectile (pillars block blasts for cover)'],
                ['L', 'Teleport Dash behind opponent (Shadow Void spawns Clone)'],
                ['O', 'Shockwave Nova — 360° knockback & projectile reflect (learned in Tower)'],
                ['I', 'Unleash Ultimate Beam / Explosion at 100% Energy'],
                ['Esc', 'Pause Match'],
              ].map(([keys, desc]) => (
                <div
                  key={keys}
                  className="flex items-baseline justify-between gap-4 border-b border-slate-800/60 pb-2"
                >
                  <span className="font-mono-num text-xs font-semibold text-cyan-300 whitespace-nowrap">
                    {keys}
                  </span>
                  <span className="text-xs text-slate-300 text-right">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Endless Tower Stats, Skills & Upgrades Modal */}
      {showProgression && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0b1222] p-5 shadow-2xl max-h-[90vh] overflow-y-auto custom-scroll">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Endless Tower Progression
                </h3>
                <p className="text-xs text-slate-400">
                  Allocate Stat Points, learn new Combat Skills, and upgrade gear for Tower runs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProgression(false)}
                aria-label="Close progression"
                className="btn-tactical rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <TowerProgressionPanel
              towerProgress={towerProgress}
              onAllocateStat={onAllocateStat}
              onUnlockSkill={onUnlockSkill}
              onBuyUpgrade={onBuyUpgrade}
              onTrainStatPoint={onTrainStatPoint}
              onTrainSkillPoint={onTrainSkillPoint}
            />
          </div>
        </div>
      )}
    </div>
  );
}
