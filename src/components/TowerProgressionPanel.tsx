import { useState } from 'react';
import { BookOpen, Check, Coins, Plus, Shield, Sparkles, TrendingUp } from 'lucide-react';
import {
  getUpgradeCost,
  SKILL_POINT_COIN_COST,
  SKILL_SPECS,
  STAT_POINT_COIN_COST,
  STAT_SPECS,
  UPGRADE_SPECS,
} from '../game/constants';
import { SkillId, StatAllocation, TowerProgress, UpgradeLevels } from '../game/types';

interface TowerProgressionPanelProps {
  towerProgress: TowerProgress;
  onAllocateStat: (stat: keyof StatAllocation) => void;
  onUnlockSkill: (skillId: SkillId) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onTrainStatPoint: () => void;
  onTrainSkillPoint: () => void;
  compact?: boolean;
}

type TabId = 'stats' | 'skills' | 'upgrades';

export function TowerProgressionPanel({
  towerProgress,
  onAllocateStat,
  onUnlockSkill,
  onBuyUpgrade,
  onTrainStatPoint,
  onTrainSkillPoint,
  compact = false,
}: TowerProgressionPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>(
    towerProgress.skillPoints > 0
      ? 'skills'
      : towerProgress.statPoints > 0
        ? 'stats'
        : 'stats'
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Top Resource & Tab Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="inline-flex rounded-lg bg-slate-900/95 p-1 border border-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`btn-tactical flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'stats'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Stat Points
            {towerProgress.statPoints > 0 && (
              <span className="font-mono-num ml-0.5 font-bold">({towerProgress.statPoints})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`btn-tactical flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'skills'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Learn Skills
            {towerProgress.skillPoints > 0 && (
              <span className="font-mono-num ml-0.5 font-bold">({towerProgress.skillPoints})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upgrades')}
            className={`btn-tactical flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              activeTab === 'upgrades'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Upgrades
          </button>
        </div>

        {/* Clean Unboxed Currency Summary */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
          <span className="text-cyan-300 font-semibold">
            {towerProgress.statPoints} Stat Pts
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-fuchsia-300 font-semibold">
            {towerProgress.skillPoints} Skill Pts
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="flex items-center gap-1 text-amber-300 font-bold">
            <Coins className="h-3.5 w-3.5" />
            {towerProgress.coins}
          </span>
        </div>
      </div>

      {/* Tab 1: Stat Points Allocation */}
      {activeTab === 'stats' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Clear Tower floors for +2 Stat Points (+3 on Boss floors), or train extra points with Coins.
            </span>
            <button
              type="button"
              disabled={towerProgress.coins < STAT_POINT_COIN_COST}
              onClick={onTrainStatPoint}
              className={`btn-tactical-amber rounded-md px-3 py-1.5 text-xs font-bold font-mono-num whitespace-nowrap cursor-pointer ${
                towerProgress.coins >= STAT_POINT_COIN_COST
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              +1 Stat Pt · {STAT_POINT_COIN_COST} Coins
            </button>
          </div>

          <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'} gap-2.5`}>
            {STAT_SPECS.map((spec) => {
              const val = towerProgress.stats[spec.key];
              const canAdd = towerProgress.statPoints > 0;
              return (
                <div
                  key={spec.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/80 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-xs font-bold text-cyan-300">
                        {spec.code}
                      </span>
                      <span className="text-sm font-semibold text-white">{spec.name}</span>
                      <span className="font-mono-num text-sm font-bold text-white ml-auto">
                        {val}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                      {spec.description}
                    </p>
                    <div className="mt-1 text-[11px] font-medium text-emerald-300">
                      {spec.effectPerPoint}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAdd}
                    onClick={() => onAllocateStat(spec.key)}
                    aria-label={`Increase ${spec.name}`}
                    className={`btn-tactical-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-bold cursor-pointer ${
                      canAdd
                        ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Learn New Skills */}
      {activeTab === 'skills' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Spend Skill Points to learn new abilities and wall/aerial techniques for Endless Tower.
            </span>
            <button
              type="button"
              disabled={towerProgress.coins < SKILL_POINT_COIN_COST}
              onClick={onTrainSkillPoint}
              className={`btn-tactical-amber rounded-md px-3 py-1.5 text-xs font-bold font-mono-num whitespace-nowrap cursor-pointer ${
                towerProgress.coins >= SKILL_POINT_COIN_COST
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              +1 Skill Pt · {SKILL_POINT_COIN_COST} Coins
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SKILL_SPECS.map((skill) => {
              const unlocked = towerProgress.unlockedSkills.includes(skill.id);
              const canUnlock = !unlocked && towerProgress.skillPoints >= skill.cost;

              return (
                <div
                  key={skill.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3.5 ${
                    unlocked
                      ? 'border-cyan-500/60 bg-cyan-950/20'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{skill.name}</span>
                      <span className="text-[11px] font-mono-num text-fuchsia-300 whitespace-nowrap">
                        {skill.kind}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300 leading-snug">{skill.summary}</p>
                    {!compact && (
                      <p className="mt-1 text-[11px] text-slate-400 leading-snug">{skill.detail}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <span className="text-[11px] font-mono-num text-slate-400">
                      {unlocked ? 'Learned & Active' : `Cost: ${skill.cost} Skill Pt${skill.cost > 1 ? 's' : ''}`}
                    </span>
                    <button
                      type="button"
                      disabled={unlocked || !canUnlock}
                      onClick={() => onUnlockSkill(skill.id)}
                      className={`btn-tactical flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                        unlocked
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : canUnlock
                            ? 'bg-fuchsia-500 text-white hover:bg-fuchsia-400'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Learned
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          Learn ({skill.cost} SP)
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Coin Upgrades */}
      {activeTab === 'upgrades' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {UPGRADE_SPECS.map((spec) => {
            const lvl = towerProgress.upgrades[spec.key];
            const isMax = lvl >= spec.maxLevel;
            const cost = getUpgradeCost(spec, lvl);
            const canAfford = !isMax && towerProgress.coins >= cost;
            return (
              <div
                key={spec.key}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white truncate">
                      {spec.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-cyan-300">
                      Lv {lvl}/{spec.maxLevel}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-300 truncate mt-0.5">
                    {spec.bonusPerLevelLabel}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyUpgrade(spec.key)}
                  className={`btn-tactical-amber rounded-md px-3 py-1.5 text-[11px] font-bold font-mono-num whitespace-nowrap shrink-0 cursor-pointer ${
                    isMax
                      ? 'bg-slate-800 text-slate-500 cursor-default'
                      : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isMax ? 'MAX' : `${cost}`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
