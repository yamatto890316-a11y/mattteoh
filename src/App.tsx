import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { MatchEndOverlay } from './components/MatchEndOverlay';
import { MenuOverlay } from './components/MenuOverlay';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import {
  ARENA_HEIGHT,
  ARENA_LIST,
  ARENA_WIDTH,
  CLASS_LIST,
  getTowerFloorConfig,
  getUpgradeCost,
  SKILL_POINT_COIN_COST,
  SKILL_SPECS,
  STAT_POINT_COIN_COST,
  UPGRADE_SPECS,
} from './game/constants';
import { GameEngine } from './game/engine';
import {
  ArenaId,
  Difficulty,
  GameMode,
  HudSnapshot,
  InputState,
  MatchResult,
  PowerClass,
  ScreenState,
  SkillId,
  StatAllocation,
  TowerProgress,
  UpgradeLevels,
} from './game/types';

const STORAGE_KEY = 'stickman_aether_clash_tower_v2';

const DEFAULT_TOWER_PROGRESS: TowerProgress = {
  coins: 0,
  statPoints: 2, // Starter Stat Points so players can customize immediately
  skillPoints: 1, // Starter Skill Point so players can learn their first new skill right away
  highestFloor: 1,
  currentFloor: 1,
  totalWins: 0,
  stats: {
    str: 0,
    agi: 0,
    vit: 0,
    foc: 0,
  },
  unlockedSkills: [],
  upgrades: {
    vitality: 0,
    kinetic: 0,
    plasma: 0,
    flux: 0,
    aegis: 0,
  },
};

function loadTowerProgress(): TowerProgress {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('stickman_aether_clash_tower_v1');
    if (!raw) return DEFAULT_TOWER_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<TowerProgress>;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      statPoints: typeof parsed.statPoints === 'number' ? parsed.statPoints : 2,
      skillPoints: typeof parsed.skillPoints === 'number' ? parsed.skillPoints : 1,
      highestFloor: typeof parsed.highestFloor === 'number' ? Math.max(1, parsed.highestFloor) : 1,
      currentFloor: typeof parsed.currentFloor === 'number' ? Math.max(1, parsed.currentFloor) : 1,
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      stats: {
        str: parsed.stats?.str ?? 0,
        agi: parsed.stats?.agi ?? 0,
        vit: parsed.stats?.vit ?? 0,
        foc: parsed.stats?.foc ?? 0,
      },
      unlockedSkills: Array.isArray(parsed.unlockedSkills) ? parsed.unlockedSkills : [],
      upgrades: {
        vitality: parsed.upgrades?.vitality ?? 0,
        kinetic: parsed.upgrades?.kinetic ?? 0,
        plasma: parsed.upgrades?.plasma ?? 0,
        flux: parsed.upgrades?.flux ?? 0,
        aegis: parsed.upgrades?.aegis ?? 0,
      },
    };
  } catch {
    return DEFAULT_TOWER_PROGRESS;
  }
}

const INITIAL_HUD: HudSnapshot = {
  playerHp: 210,
  playerMaxHp: 210,
  playerDisplayHp: 210,
  playerEnergy: 25,
  playerMaxEnergy: 100,
  playerCombo: 0,
  playerClass: 'lightning',
  playerDashReady: 1,
  playerBlastReady: 1,
  playerNovaUnlocked: false,
  playerNovaReady: 1,
  playerBlocking: false,
  playerCounterReady: false,
  playerWallHanging: false,
  playerSecondWindReady: false,

  botHp: 245,
  botMaxHp: 245,
  botDisplayHp: 245,
  botEnergy: 25,
  botMaxEnergy: 100,
  botCombo: 0,
  botClass: 'solar',
  botName: 'Solar Blazer · Challenger',

  arenaName: 'Aether Sanctum',
  roundNumber: 1,
  playerRoundsWon: 0,
  botRoundsWon: 0,
  roundTimer: 99,
  bannerText: '',
  bannerSubtext: '',
  mode: 'duel',
  towerFloor: 1,
  difficulty: 'challenger',
};

const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  melee: false,
  blast: false,
  dash: false,
  skill: false,
  ultimate: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const keyInputRef = useRef<InputState>({ ...EMPTY_INPUT });
  const touchInputRef = useRef<InputState>({ ...EMPTY_INPUT });

  const [screen, setScreen] = useState<ScreenState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('duel');
  const [playerClass, setPlayerClass] = useState<PowerClass>('lightning');
  const [difficulty, setDifficulty] = useState<Difficulty>('challenger');
  const [selectedArena, setSelectedArena] = useState<ArenaId | 'random'>('random');
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [towerProgress, setTowerProgress] = useState<TowerProgress>(loadTowerProgress);

  const syncMergedInput = useCallback(() => {
    const k = keyInputRef.current;
    const t = touchInputRef.current;
    engineRef.current?.setPlayerInput({
      left: k.left || t.left,
      right: k.right || t.right,
      up: k.up || t.up,
      down: k.down || t.down,
      melee: k.melee || t.melee,
      blast: k.blast || t.blast,
      dash: k.dash || t.dash,
      skill: k.skill || t.skill,
      ultimate: k.ultimate || t.ultimate,
    });
  }, []);

  const clearInputs = useCallback(() => {
    keyInputRef.current = { ...EMPTY_INPUT };
    touchInputRef.current = { ...EMPTY_INPUT };
    syncMergedInput();
  }, [syncMergedInput]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(towerProgress));
    } catch {
      // Ignore storage quota errors
    }
  }, [towerProgress]);

  const handleMatchEnd = useCallback((result: MatchResult) => {
    setMatchResult(result);
    if (result.mode === 'tower') {
      setTowerProgress((prev) => {
        const nextFloor = result.winner === 'player' ? prev.currentFloor + 1 : prev.currentFloor;
        return {
          ...prev,
          coins: prev.coins + result.coinsEarned,
          statPoints: prev.statPoints + result.statPointsEarned,
          skillPoints: prev.skillPoints + result.skillPointsEarned,
          currentFloor: nextFloor,
          highestFloor: Math.max(prev.highestFloor, nextFloor),
          totalWins: result.winner === 'player' ? prev.totalWins + 1 : prev.totalWins,
        };
      });
      setScreen(result.winner === 'player' ? 'TOWER_CLEAR' : 'MATCH_OVER');
    } else {
      setScreen('MATCH_OVER');
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onMatchEnd: handleMatchEnd,
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [handleMatchEnd]);

  const launchMatch = useCallback(
    (overrideFloor?: number) => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      clearInputs();
      setMatchResult(null);

      const floor = overrideFloor ?? towerProgress.currentFloor;
      let botClass: PowerClass;
      let matchDiff: Difficulty;
      let arenaId: ArenaId;

      if (mode === 'tower') {
        const floorCfg = getTowerFloorConfig(floor);
        botClass = floorCfg.botClass;
        matchDiff = floorCfg.difficulty;
        arenaId = floorCfg.arenaId;
      } else {
        const others = CLASS_LIST.filter((c) => c !== playerClass);
        botClass = others[Math.floor(Math.random() * others.length)];
        matchDiff = difficulty;
        arenaId =
          selectedArena === 'random'
            ? ARENA_LIST[Math.floor(Math.random() * ARENA_LIST.length)]
            : selectedArena;
      }

      engineRef.current?.startMatch({
        mode,
        playerClass,
        botClass,
        difficulty: matchDiff,
        arenaId,
        towerFloor: floor,
        upgrades: towerProgress.upgrades,
        stats: towerProgress.stats,
        unlockedSkills: towerProgress.unlockedSkills,
      });
      setScreen('PLAYING');
    },
    [
      clearInputs,
      difficulty,
      mode,
      playerClass,
      selectedArena,
      towerProgress.currentFloor,
      towerProgress.stats,
      towerProgress.unlockedSkills,
      towerProgress.upgrades,
    ]
  );

  useEffect(() => {
    const mapKey = (code: string): keyof InputState | null => {
      switch (code) {
        case 'KeyA':
        case 'ArrowLeft':
          return 'left';
        case 'KeyD':
        case 'ArrowRight':
          return 'right';
        case 'KeyW':
        case 'ArrowUp':
          return 'up';
        case 'KeyS':
        case 'ArrowDown':
          return 'down';
        case 'KeyJ':
          return 'melee';
        case 'KeyK':
          return 'blast';
        case 'KeyL':
          return 'dash';
        case 'KeyO':
          return 'skill';
        case 'KeyI':
          return 'ultimate';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (screen === 'PLAYING') {
          engineRef.current?.setPaused(true);
          clearInputs();
          setScreen('PAUSED');
        } else if (screen === 'PAUSED') {
          engineRef.current?.setPaused(false);
          setScreen('PLAYING');
        }
        return;
      }

      if (screen !== 'PLAYING') return;
      const mapped = mapKey(e.code);
      if (!mapped) return;

      e.preventDefault();
      soundEngine.unlock();
      keyInputRef.current[mapped] = true;
      syncMergedInput();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = mapKey(e.code);
      if (!mapped) return;
      keyInputRef.current[mapped] = false;
      syncMergedInput();
    };

    const onBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearInputs, screen, syncMergedInput]);

  const handleTouchInput = useCallback(
    (key: keyof InputState, pressed: boolean) => {
      if (pressed) soundEngine.unlock();
      touchInputRef.current[key] = pressed;
      syncMergedInput();
    },
    [syncMergedInput]
  );

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playUiClick();
  }, [muted]);

  const handlePause = useCallback(() => {
    if (screen !== 'PLAYING') return;
    soundEngine.playUiClick();
    engineRef.current?.setPaused(true);
    clearInputs();
    setScreen('PAUSED');
  }, [clearInputs, screen]);

  const handleResume = useCallback(() => {
    soundEngine.playUiClick();
    engineRef.current?.setPaused(false);
    setScreen('PLAYING');
  }, []);

  const handleReturnToMenu = useCallback(() => {
    soundEngine.playUiClick();
    clearInputs();
    setMatchResult(null);
    engineRef.current?.setupAttractMode();
    setScreen('TITLE_MENU');
  }, [clearInputs]);

  const handleAllocateStat = useCallback((stat: keyof StatAllocation) => {
    soundEngine.unlock();
    setTowerProgress((prev) => {
      if (prev.statPoints <= 0) return prev;
      soundEngine.playUiClick();
      return {
        ...prev,
        statPoints: prev.statPoints - 1,
        stats: {
          ...prev.stats,
          [stat]: prev.stats[stat] + 1,
        },
      };
    });
  }, []);

  const handleUnlockSkill = useCallback((skillId: SkillId) => {
    soundEngine.unlock();
    const spec = SKILL_SPECS.find((s) => s.id === skillId);
    if (!spec) return;
    setTowerProgress((prev) => {
      if (prev.unlockedSkills.includes(skillId) || prev.skillPoints < spec.cost) {
        return prev;
      }
      soundEngine.playVictory();
      return {
        ...prev,
        skillPoints: prev.skillPoints - spec.cost,
        unlockedSkills: [...prev.unlockedSkills, skillId],
      };
    });
  }, []);

  const handleTrainStatPoint = useCallback(() => {
    soundEngine.unlock();
    setTowerProgress((prev) => {
      if (prev.coins < STAT_POINT_COIN_COST) return prev;
      soundEngine.playUiClick();
      return {
        ...prev,
        coins: prev.coins - STAT_POINT_COIN_COST,
        statPoints: prev.statPoints + 1,
      };
    });
  }, []);

  const handleTrainSkillPoint = useCallback(() => {
    soundEngine.unlock();
    setTowerProgress((prev) => {
      if (prev.coins < SKILL_POINT_COIN_COST) return prev;
      soundEngine.playVictory();
      return {
        ...prev,
        coins: prev.coins - SKILL_POINT_COIN_COST,
        skillPoints: prev.skillPoints + 1,
      };
    });
  }, []);

  const handleBuyUpgrade = useCallback((key: keyof UpgradeLevels) => {
    soundEngine.unlock();
    const spec = UPGRADE_SPECS.find((u) => u.key === key);
    if (!spec) return;
    setTowerProgress((prev) => {
      const currentLvl = prev.upgrades[key];
      if (currentLvl >= spec.maxLevel) return prev;
      const cost = getUpgradeCost(spec, currentLvl);
      if (prev.coins < cost) return prev;
      soundEngine.playVictory();
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: currentLvl + 1,
        },
      };
    });
  }, []);

  const handleResetTowerFloor = useCallback(() => {
    soundEngine.playUiClick();
    setTowerProgress((prev) => ({
      ...prev,
      currentFloor: 1,
    }));
  }, []);

  return (
    <div className="relative flex h-dvh w-screen flex-col bg-[#060913] overflow-hidden">
      {/* Main Arena Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#050812]">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="h-full w-full object-contain"
        />

        {screen !== 'TITLE_MENU' && (
          <HudOverlay
            hud={hud}
            muted={muted}
            onToggleMute={handleToggleMute}
            onPause={handlePause}
          />
        )}

        {screen === 'TITLE_MENU' && (
          <MenuOverlay
            mode={mode}
            onModeChange={(m) => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setMode(m);
            }}
            playerClass={playerClass}
            onPlayerClassChange={(c) => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setPlayerClass(c);
            }}
            difficulty={difficulty}
            onDifficultyChange={(d) => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setDifficulty(d);
            }}
            selectedArena={selectedArena}
            onArenaChange={(a) => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setSelectedArena(a);
            }}
            towerProgress={towerProgress}
            onAllocateStat={handleAllocateStat}
            onUnlockSkill={handleUnlockSkill}
            onBuyUpgrade={handleBuyUpgrade}
            onTrainStatPoint={handleTrainStatPoint}
            onTrainSkillPoint={handleTrainSkillPoint}
            onResetTowerFloor={handleResetTowerFloor}
            onStartMatch={() => launchMatch()}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        )}

        <MatchEndOverlay
          screen={screen}
          result={matchResult}
          towerProgress={towerProgress}
          onResume={handleResume}
          onPlayAgain={() =>
            launchMatch(matchResult?.mode === 'tower' ? matchResult.towerFloor : undefined)
          }
          onNextTowerFloor={() => launchMatch(towerProgress.currentFloor)}
          onReturnToMenu={handleReturnToMenu}
          onAllocateStat={handleAllocateStat}
          onUnlockSkill={handleUnlockSkill}
          onBuyUpgrade={handleBuyUpgrade}
          onTrainStatPoint={handleTrainStatPoint}
          onTrainSkillPoint={handleTrainSkillPoint}
        />
      </div>

      {screen === 'PLAYING' && (
        <TouchControls hud={hud} onInputChange={handleTouchInput} />
      )}
    </div>
  );
}
