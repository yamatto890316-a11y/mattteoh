import { Pause, Volume2, VolumeX } from 'lucide-react';
import { CLASS_SPECS } from '../game/constants';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({ hud, muted, onToggleMute, onPause }: HudOverlayProps) {
  const playerHpPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const playerLagPct = Math.max(0, Math.min(100, (hud.playerDisplayHp / hud.playerMaxHp) * 100));
  const playerEnergyPct = Math.max(0, Math.min(100, (hud.playerEnergy / hud.playerMaxEnergy) * 100));
  const playerUltReady = hud.playerEnergy >= hud.playerMaxEnergy;

  const botHpPct = Math.max(0, Math.min(100, (hud.botHp / hud.botMaxHp) * 100));
  const botLagPct = Math.max(0, Math.min(100, (hud.botDisplayHp / hud.botMaxHp) * 100));
  const botEnergyPct = Math.max(0, Math.min(100, (hud.botEnergy / hud.botMaxEnergy) * 100));
  const botUltReady = hud.botEnergy >= hud.botMaxEnergy;

  const playerSpec = CLASS_SPECS[hud.playerClass];
  const isDuel = hud.mode === 'duel';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
      {/* Top Fighting HUD Bar */}
      <div className="w-full px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="mx-auto max-w-[1280px] grid grid-cols-[1fr_auto_1fr] items-start gap-3 sm:gap-5">
          {/* Player (Left - Cyan) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-display text-base sm:text-xl font-bold tracking-wide text-cyan-300 truncate">
                  {playerSpec.name}
                </span>
                <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
                  Player
                </span>
              </div>
              <span className="font-mono-num text-xs sm:text-sm font-semibold text-slate-200 whitespace-nowrap">
                {hud.playerHp} / {hud.playerMaxHp}
              </span>
            </div>

            {/* Health Bar */}
            <div className="relative h-4 sm:h-5 w-full overflow-hidden rounded-sm bg-slate-900/90 border border-slate-700/80">
              <div
                className="absolute inset-y-0 left-0 bg-slate-100/80 transition-[width] duration-150"
                style={{ width: `${playerLagPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-600 via-cyan-400 to-sky-300"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>

            {/* Energy Bar & Round Pips */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 flex items-center gap-2">
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-900/90 border border-slate-700/70">
                  <div
                    className={`absolute inset-y-0 left-0 transition-colors ${
                      playerUltReady
                        ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-white'
                        : 'bg-gradient-to-r from-sky-700 to-cyan-400'
                    }`}
                    style={{ width: `${playerEnergyPct}%` }}
                  />
                </div>
                <span
                  className={`font-mono-num text-[11px] font-bold whitespace-nowrap ${
                    playerUltReady ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {playerUltReady ? 'ULT READY [I]' : `${hud.playerEnergy}%`}
                </span>
              </div>

              {isDuel && (
                <div className="flex items-center gap-1.5" aria-label={`Player rounds won: ${hud.playerRoundsWon}`}>
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rotate-45 border ${
                        idx < hud.playerRoundsWon
                          ? 'bg-cyan-400 border-cyan-200 shadow-[0_0_8px_#22d3ee]'
                          : 'bg-slate-900/80 border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Player Combo & Wall-Hang Callouts */}
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              {hud.playerCombo >= 2 && (
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl sm:text-3xl font-extrabold text-cyan-300 drop-shadow-[0_2px_8px_rgba(34,211,238,0.65)] font-mono-num">
                    {hud.playerCombo}
                  </span>
                  <span className="font-display text-sm sm:text-base font-bold text-slate-200 tracking-wider">
                    HIT COMBO
                  </span>
                </div>
              )}
              {hud.playerWallHanging && (
                <span className="text-xs font-semibold text-amber-300 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                  Wall Grip · W Jump / J Ambush Kick
                </span>
              )}
              {hud.playerSecondWindReady && (
                <span className="text-[11px] font-medium text-emerald-300/90">
                  Second Wind Ready
                </span>
              )}
            </div>
          </div>

          {/* Center Timer & Controls */}
          <div className="flex flex-col items-center gap-1 px-2 sm:px-4">
            <div className="text-[11px] sm:text-xs font-medium text-slate-300 whitespace-nowrap">
              {isDuel
                ? `Round ${hud.roundNumber} · ${hud.arenaName}`
                : `Floor ${hud.towerFloor} · ${hud.arenaName}`}
            </div>
            <div className="font-display font-mono-num text-3xl sm:text-4xl font-bold leading-none text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {hud.roundTimer}
            </div>
            <div className="pointer-events-auto mt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause game"
                className="btn-tactical flex h-8 w-8 items-center justify-center rounded-md bg-slate-900/80 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-cyan-400/70 hover:text-white cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="btn-tactical flex h-8 w-8 items-center justify-center rounded-md bg-slate-900/80 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:border-cyan-400/70 hover:text-white cursor-pointer"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Opponent Bot (Right - Crimson) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-num text-xs sm:text-sm font-semibold text-slate-200 whitespace-nowrap">
                {hud.botHp} / {hud.botMaxHp}
              </span>
              <span className="font-display text-base sm:text-xl font-bold tracking-wide text-rose-400 truncate text-right">
                {hud.botName}
              </span>
            </div>

            {/* Health Bar (drains right-to-left) */}
            <div className="relative h-4 sm:h-5 w-full overflow-hidden rounded-sm bg-slate-900/90 border border-slate-700/80">
              <div
                className="absolute inset-y-0 right-0 bg-slate-100/80 transition-[width] duration-150"
                style={{ width: `${botLagPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-rose-600 via-rose-500 to-orange-400"
                style={{ width: `${botHpPct}%` }}
              />
            </div>

            {/* Bot Energy Bar & Round Pips */}
            <div className="flex items-center justify-between gap-3">
              {isDuel && (
                <div className="flex items-center gap-1.5" aria-label={`Bot rounds won: ${hud.botRoundsWon}`}>
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rotate-45 border ${
                        idx < hud.botRoundsWon
                          ? 'bg-rose-500 border-rose-200 shadow-[0_0_8px_#f43f5e]'
                          : 'bg-slate-900/80 border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="flex-1 flex items-center gap-2">
                <span
                  className={`font-mono-num text-[11px] font-bold whitespace-nowrap ${
                    botUltReady ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {botUltReady ? 'ULT CHARGED' : `${hud.botEnergy}%`}
                </span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-900/90 border border-slate-700/70">
                  <div
                    className={`absolute inset-y-0 right-0 transition-colors ${
                      botUltReady
                        ? 'bg-gradient-to-l from-amber-400 via-yellow-300 to-white'
                        : 'bg-gradient-to-l from-rose-700 to-rose-400'
                    }`}
                    style={{ width: `${botEnergyPct}%` }}
                  />
                </div>
              </div>
            </div>

            {hud.botCombo >= 2 && (
              <div className="mt-1 flex items-baseline justify-end gap-1.5">
                <span className="font-display text-sm sm:text-base font-bold text-slate-200 tracking-wider">
                  HIT COMBO
                </span>
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-rose-400 drop-shadow-[0_2px_8px_rgba(244,63,94,0.65)] font-mono-num">
                  {hud.botCombo}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center Match Banner (ROUND 1 / FIGHT! / K.O.!) */}
      {hud.bannerText && (
        <div className="flex flex-col items-center justify-center px-4 text-center">
          <div className="font-display text-5xl sm:text-7xl font-extrabold tracking-wider text-white drop-shadow-[0_4px_24px_rgba(6,182,212,0.55)]">
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="mt-1 text-sm sm:text-base font-semibold tracking-widest text-cyan-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {hud.bannerSubtext}
            </div>
          )}
        </div>
      )}

      {/* Spacer for bottom layout balance */}
      <div className="h-4" />
    </div>
  );
}
