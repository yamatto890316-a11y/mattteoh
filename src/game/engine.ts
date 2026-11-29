import { BotAI } from './ai';
import { soundEngine } from './audio';
import {
  AIR_ACCEL,
  AIR_FRICTION,
  ARENA_HEIGHT,
  ARENA_LAYOUTS,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_WIDTH,
  CLASS_SPECS,
  DIFFICULTY_SPECS,
  DOUBLE_JUMP_VELOCITY,
  getTowerFloorConfig,
  GRAVITY,
  GROUND_FRICTION,
  GROUND_Y,
  JUMP_VELOCITY,
  MOVE_ACCEL,
  WALL_JUMP_VX,
  WALL_JUMP_VY,
  WALL_SLIDE_MAX_VY,
} from './constants';
import {
  buildSkeletonPose,
  createInitialScarf,
  drawFighterComplete,
  drawSkeleton,
  updateScarfPhysics,
} from './skeleton';
import {
  ArenaId,
  ArenaLayout,
  BeamEffect,
  Difficulty,
  Fighter,
  FloatingText,
  GameMode,
  HudSnapshot,
  InputState,
  LightningArc,
  MatchResult,
  Particle,
  PowerClass,
  Projectile,
  RuntimePillar,
  RuntimePlatform,
  ShadowClone,
  Shockwave,
  SkillId,
  StatAllocation,
  UpgradeLevels,
  Vec2,
} from './types';

interface StarMote {
  x: number;
  y: number;
  vy: number;
  size: number;
  alpha: number;
  hue: string;
}

export interface MatchConfig {
  mode: GameMode;
  playerClass: PowerClass;
  botClass: PowerClass;
  difficulty: Difficulty;
  arenaId: ArenaId;
  towerFloor: number;
  upgrades: UpgradeLevels;
  stats: StatAllocation;
  unlockedSkills: SkillId[];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchEnd: (result: MatchResult) => void;
}

const DEFAULT_STATS: StatAllocation = { str: 0, agi: 0, vit: 0, foc: 0 };
const OBSTACLE_RESPAWN_TIME = 11.5;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudEmitTimer = 0;

  private mode: GameMode = 'duel';
  private difficulty: Difficulty = 'challenger';
  private arena: ArenaLayout = ARENA_LAYOUTS.sanctum;
  private towerFloor = 1;
  private botName = 'Crimson Challenger';
  private upgrades: UpgradeLevels = {
    vitality: 0,
    kinetic: 0,
    plasma: 0,
    flux: 0,
    aegis: 0,
  };
  private stats: StatAllocation = { ...DEFAULT_STATS };
  private unlockedSkills: SkillId[] = [];

  private player!: Fighter;
  private bot!: Fighter;
  private botAI = new BotAI();
  private demoPlayerAI = new BotAI();

  private activePlatforms: RuntimePlatform[] = [];
  private activePillars: RuntimePillar[] = [];

  private projectiles: Projectile[] = [];
  private clones: ShadowClone[] = [];
  private beams: BeamEffect[] = [];
  private particles: Particle[] = [];
  private arcs: LightningArc[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientMotes: StarMote[] = [];

  private nextEntityId = 1;

  // Game flow
  private isAttractMode = true;
  private isPaused = false;
  private roundNumber = 1;
  private playerRoundsWon = 0;
  private botRoundsWon = 0;
  private roundTimer = 99;
  private roundPhase: 'intro' | 'fight' | 'ko_slowmo' | 'round_end' | 'match_over' = 'fight';
  private phaseTimer = 0;
  private bannerText = '';
  private bannerSubtext = '';

  // Juice
  private hitStopTimer = 0;
  private shakeIntensity = 0;
  private screenFlashAlpha = 0;
  private screenFlashColor = '#ffffff';
  private timeScale = 1;
  private arenaTime = 0;
  private floorPulse = 0;

  // Match telemetry
  private maxComboAchieved = 0;
  private totalDamageDealt = 0;
  private ultimatesUsed = 0;
  private perfectRoundAchieved = false;

  // Inputs
  private playerInput: InputState = {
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
  private prevPlayerUp = false;
  private prevPlayerMelee = false;
  private prevPlayerBlast = false;
  private prevPlayerDash = false;
  private prevPlayerSkill = false;
  private prevPlayerUltimate = false;

  private prevBotUp = false;
  private prevBotMelee = false;
  private prevBotBlast = false;
  private prevBotDash = false;
  private prevBotSkill = false;
  private prevBotUltimate = false;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.initAmbientMotes();
    this.setupAttractMode();
  }

  private initAmbientMotes(): void {
    this.ambientMotes = Array.from({ length: 48 }, () => ({
      x: Math.random() * ARENA_WIDTH,
      y: Math.random() * GROUND_Y,
      vy: -(12 + Math.random() * 28),
      size: 1.2 + Math.random() * 2.4,
      alpha: 0.15 + Math.random() * 0.45,
      hue: Math.random() > 0.5 ? '#22d3ee' : '#f43f5e',
    }));
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.033, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.isPaused) {
        this.update(rawDt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.lastTime = performance.now();
  }

  public setPlayerInput(input: InputState): void {
    this.playerInput = input;
  }

  public setupAttractMode(): void {
    this.isAttractMode = true;
    this.isPaused = false;
    this.mode = 'duel';
    this.difficulty = 'challenger';
    this.arena = ARENA_LAYOUTS.sanctum;
    this.roundPhase = 'fight';
    this.bannerText = '';
    this.bannerSubtext = '';
    this.timeScale = 1;
    this.clearEffects();
    this.initArenaObstacles();
    this.player = this.createFighter('player', 'lightning', 320, 1, 1, 1, false);
    this.bot = this.createFighter('bot', 'solar', ARENA_WIDTH - 320, -1, 1, 1, false);
    this.botAI.reset();
    this.demoPlayerAI.reset();
  }

  public startMatch(config: MatchConfig): void {
    this.isAttractMode = false;
    this.isPaused = false;
    this.mode = config.mode;
    this.difficulty = config.difficulty;
    this.arena = ARENA_LAYOUTS[config.arenaId];
    this.towerFloor = config.towerFloor;
    this.upgrades = { ...config.upgrades };
    this.stats = { ...config.stats };
    this.unlockedSkills = [...config.unlockedSkills];

    this.roundNumber = 1;
    this.playerRoundsWon = 0;
    this.botRoundsWon = 0;
    this.maxComboAchieved = 0;
    this.totalDamageDealt = 0;
    this.ultimatesUsed = 0;
    this.perfectRoundAchieved = false;

    const towerCfg = config.mode === 'tower' ? getTowerFloorConfig(config.towerFloor) : null;
    const diffSpec = DIFFICULTY_SPECS[config.difficulty];
    this.botName = towerCfg
      ? towerCfg.botName
      : `${CLASS_SPECS[config.botClass].name} · ${diffSpec.label}`;

    this.resetRound(config.playerClass, config.botClass);
  }

  private resetRound(playerClass: PowerClass, botClass: PowerClass): void {
    this.clearEffects();
    this.initArenaObstacles();
    this.timeScale = 1;
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.roundTimer = 99;
    this.botAI.reset();

    const applyProgression = this.mode === 'tower';
    const diffSpec = DIFFICULTY_SPECS[this.difficulty];
    const towerCfg = this.mode === 'tower' ? getTowerFloorConfig(this.towerFloor) : null;

    const botHpMult = towerCfg ? towerCfg.hpMult : diffSpec.hpMult;
    const botDmgMult = towerCfg ? towerCfg.damageMult : diffSpec.damageMult;

    this.player = this.createFighter('player', playerClass, 240, 1, 1, 1, applyProgression);
    this.bot = this.createFighter(
      'bot',
      botClass,
      ARENA_WIDTH - 240,
      -1,
      botHpMult,
      botDmgMult,
      false
    );

    this.roundPhase = 'intro';
    this.phaseTimer = 1.25;
    this.bannerText =
      this.mode === 'tower' ? `FLOOR ${this.towerFloor}` : `ROUND ${this.roundNumber}`;
    this.bannerSubtext =
      this.mode === 'tower' && towerCfg?.isBossFloor
        ? `BOSS · ${this.arena.name.toUpperCase()}`
        : this.arena.name.toUpperCase();
    soundEngine.playRoundStart();
    this.emitHud();
  }

  private createFighter(
    id: 'player' | 'bot',
    powerClass: PowerClass,
    x: number,
    facing: 1 | -1,
    hpMult: number,
    dmgMult: number,
    applyProgression: boolean
  ): Fighter {
    const spec = CLASS_SPECS[powerClass];
    const skills = new Set<SkillId>(applyProgression ? this.unlockedSkills : []);

    // Combine Coin Upgrades + Stat Points (STR, AGI, VIT, FOC)
    const vitHpBonus = applyProgression ? this.upgrades.vitality * 22 + this.stats.vit * 16 : 0;
    const maxHp = Math.round(spec.maxHp * hpMult + vitHpBonus);

    const meleeBonus = applyProgression
      ? 1 + this.upgrades.kinetic * 0.09 + this.stats.str * 0.06
      : 1;
    const blastBonus = applyProgression
      ? 1 + this.upgrades.plasma * 0.1 + this.stats.foc * 0.06
      : 1;
    const energyBonus = applyProgression
      ? 1 + this.upgrades.flux * 0.12 + this.stats.foc * 0.05
      : 1;
    const speedMult = applyProgression ? Math.min(1.42, 1 + this.stats.agi * 0.035) : 1;
    const jumpMult = applyProgression ? Math.min(1.22, 1 + this.stats.agi * 0.018) : 1;
    const dashScale = applyProgression
      ? Math.max(0.5, 1 - this.upgrades.flux * 0.06 - this.stats.agi * 0.025)
      : 1;
    const shieldReduction = Math.min(
      0.92,
      0.75 + (applyProgression ? this.upgrades.aegis * 0.03 + this.stats.vit * 0.01 : 0)
    );

    const maxJumps = skills.has('triple_jump') ? 3 : 2;
    const isPlayer = id === 'player';

    return {
      id,
      name: isPlayer ? `Cyan ${spec.name}` : this.botName,
      powerClass,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      hp: maxHp,
      maxHp,
      displayHp: maxHp,
      energy: 25,
      maxEnergy: 100,
      grounded: true,
      onPlatform: false,
      platformDropTimer: 0,
      wallSlideDir: 0,
      wallStickTimer: 0,
      wallAmbushTimer: 0,
      jumpsLeft: maxJumps,
      maxJumps,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      actionHitApplied: false,
      comboStep: 0,
      comboResetTimer: 0,
      comboCount: 0,
      comboDisplayTimer: 0,
      hitstunTimer: 0,
      invulnTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: spec.dashCooldown * dashScale,
      blastCooldown: 0,
      blastMaxCooldown: spec.blastCooldown,
      novaCooldown: 0,
      novaMaxCooldown: 4.5 * Math.max(0.65, dashScale),
      blockHoldTime: 0,
      counterWindowTimer: 0,
      counterReadyCooldown: 0,
      animTime: 0,
      coreColor: isPlayer ? '#22d3ee' : '#f43f5e',
      glowColor: isPlayer ? '#06b6d4' : '#e11d48',
      accentColor: spec.accentHex,
      afterimages: [],
      afterimageTimer: 0,
      scarfNodes: createInitialScarf(x, GROUND_Y),
      speedMult,
      jumpMult,
      damageMult: dmgMult * meleeBonus,
      blastMult: dmgMult * blastBonus,
      energyGainMult: spec.energyGainRate * energyBonus,
      shieldReduction,
      slamActive: false,
      ultimatePhase: 0,
      ultimateTargetX: x,
      unlockedSkills: skills,
      secondWindUsed: false,
    };
  }

  private clearEffects(): void {
    this.projectiles = [];
    this.clones = [];
    this.beams = [];
    this.particles = [];
    this.arcs = [];
    this.shockwaves = [];
    this.floatingTexts = [];
  }

  private initArenaObstacles(): void {
    this.activePlatforms = this.arena.platforms.map((plat) => {
      const maxHp = plat.maxHp ?? 90;
      return {
        ...plat,
        id: this.nextEntityId++,
        hp: maxHp,
        maxHp,
        breakable: plat.breakable ?? true,
        broken: false,
        respawnTimer: 0,
        hitFlashTimer: 0,
        shakeTimer: 0,
      };
    });

    this.activePillars = this.arena.pillars.map((pl) => {
      const maxHp = pl.maxHp ?? 110;
      return {
        ...pl,
        id: this.nextEntityId++,
        hp: maxHp,
        maxHp,
        breakable: pl.breakable ?? true,
        broken: false,
        respawnTimer: 0,
        hitFlashTimer: 0,
        shakeTimer: 0,
      };
    });
  }

  private updateObstacles(dt: number): void {
    const updateList = (list: (RuntimePlatform | RuntimePillar)[]) => {
      for (const obs of list) {
        if (obs.hitFlashTimer > 0) obs.hitFlashTimer = Math.max(0, obs.hitFlashTimer - dt);
        if (obs.shakeTimer > 0) obs.shakeTimer = Math.max(0, obs.shakeTimer - dt);
        if (obs.broken) {
          obs.respawnTimer -= dt;
          if (obs.respawnTimer <= 0) {
            obs.broken = false;
            obs.hp = obs.maxHp;
            obs.hitFlashTimer = 0.28;
            const cx = obs.x + obs.w * 0.5;
            const cy = obs.y + obs.h * 0.5;
            this.spawnShockwave(cx, cy, Math.max(obs.w, obs.h) * 0.72, this.arena.accentColor, 3.5);
            this.spawnBurst(cx, cy, 12, this.arena.accentColor, 220);
          }
        }
      }
    };
    updateList(this.activePlatforms);
    updateList(this.activePillars);
  }

  private damageObstacle(
    obs: RuntimePlatform | RuntimePillar,
    dmg: number,
    impactX: number,
    impactY: number,
    kind: 'pillar' | 'platform'
  ): void {
    if (obs.broken) return;
    obs.hitFlashTimer = 0.14;
    obs.shakeTimer = 0.16;

    if (!obs.breakable) {
      soundEngine.playBlock(false);
      this.spawnBurst(impactX, impactY, 8, '#94a3b8', 210);
      return;
    }

    obs.hp = Math.max(0, obs.hp - Math.max(4, Math.round(dmg)));

    if (obs.hp <= 0) {
      obs.broken = true;
      obs.respawnTimer = OBSTACLE_RESPAWN_TIME;
      soundEngine.playObstacleShatter();
      this.shakeIntensity = Math.max(this.shakeIntensity, 13);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);

      const cx = obs.x + obs.w * 0.5;
      const cy = obs.y + obs.h * 0.5;
      const shardCount = kind === 'pillar' ? 24 : 18;
      for (let i = 0; i < shardCount; i++) {
        const px = obs.x + Math.random() * obs.w;
        const py = obs.y + Math.random() * obs.h;
        const ang = Math.atan2(py - impactY, px - impactX) + (Math.random() - 0.5) * 1.1;
        const spd = 160 + Math.random() * 340;
        const color =
          i % 3 === 0 ? this.arena.accentColor : i % 2 === 0 ? '#64748b' : '#334155';
        this.spawnParticle(
          px,
          py,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 140,
          4.5 + Math.random() * 5.5,
          0.48 + Math.random() * 0.42,
          color,
          720,
          'shard'
        );
      }

      this.spawnShockwave(cx, cy, Math.max(obs.w, obs.h) * 0.85, this.arena.accentColor, 4.5);
      this.spawnShockwave(cx, cy, Math.max(obs.w, obs.h) * 0.52, '#fbbf24', 3);
      this.spawnFloatingText(cx, obs.y - 12, 'SHATTERED!', '#fbbf24', 0.92);

      // Dislodge fighters standing on or wall-hanging against the shattered obstacle
      for (const fighter of [this.player, this.bot]) {
        if (!fighter) continue;
        if (kind === 'platform') {
          if (
            fighter.onPlatform &&
            fighter.x >= obs.x - 18 &&
            fighter.x <= obs.x + obs.w + 18 &&
            Math.abs(fighter.y - obs.y) <= 12
          ) {
            fighter.grounded = false;
            fighter.onPlatform = false;
            fighter.vy = Math.max(fighter.vy, 75);
          }
        } else {
          if (
            fighter.grounded &&
            fighter.x >= obs.x - 22 &&
            fighter.x <= obs.x + obs.w + 22 &&
            Math.abs(fighter.y - obs.y) <= 12
          ) {
            fighter.grounded = false;
            fighter.vy = Math.max(fighter.vy, 75);
          }
          if (
            fighter.wallSlideDir !== 0 &&
            fighter.y > obs.y &&
            fighter.y - 84 < obs.y + obs.h &&
            fighter.x >= obs.x - 28 &&
            fighter.x <= obs.x + obs.w + 28
          ) {
            fighter.wallSlideDir = 0;
            fighter.wallStickTimer = 0;
          }
        }
      }
    } else {
      soundEngine.playObstacleCrack();
      for (let i = 0; i < 7; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 110 + Math.random() * 210;
        this.spawnParticle(
          impactX,
          impactY,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 90,
          3 + Math.random() * 3.5,
          0.26 + Math.random() * 0.24,
          i % 2 === 0 ? this.arena.accentColor : '#94a3b8',
          620,
          'shard'
        );
      }
    }
  }

  private damageNearbyObstacles(cx: number, cy: number, radius: number, dmg: number): void {
    const checkList = (list: (RuntimePlatform | RuntimePillar)[], kind: 'pillar' | 'platform') => {
      for (const obs of list) {
        if (obs.broken || !obs.breakable) continue;
        const closestX = Math.max(obs.x, Math.min(cx, obs.x + obs.w));
        const closestY = Math.max(obs.y, Math.min(cy, obs.y + obs.h));
        if (Math.hypot(cx - closestX, cy - closestY) <= radius) {
          this.damageObstacle(obs, dmg, closestX, closestY, kind);
        }
      }
    };
    checkList(this.activePillars, 'pillar');
    checkList(this.activePlatforms, 'platform');
  }

  private update(rawDt: number): void {
    this.arenaTime += rawDt;

    for (const m of this.ambientMotes) {
      m.y += m.vy * rawDt;
      if (m.y < -10) {
        m.y = GROUND_Y + 4;
        m.x = Math.random() * ARENA_WIDTH;
      }
    }

    if (this.floorPulse > 0) this.floorPulse = Math.max(0, this.floorPulse - rawDt * 2.4);
    if (this.screenFlashAlpha > 0)
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - rawDt * 3.2);
    if (this.shakeIntensity > 0)
      this.shakeIntensity = Math.max(0, this.shakeIntensity - rawDt * 42);

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      return;
    }

    const dt = rawDt * this.timeScale;

    if (this.isAttractMode) {
      this.updateAttractMode(dt);
      return;
    }

    if (this.roundPhase === 'intro') {
      this.phaseTimer -= rawDt;
      this.updateFighterPassive(this.player, dt);
      this.updateFighterPassive(this.bot, dt);
      if (this.phaseTimer <= 0.35) {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = '';
      }
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'fight';
        this.bannerText = '';
        this.bannerSubtext = '';
      }
      this.updateEffects(dt);
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.roundPhase === 'ko_slowmo') {
      this.phaseTimer -= rawDt;
      this.updateFighterPhysics(this.player, dt, {
        left: false,
        right: false,
        up: false,
        down: false,
        melee: false,
        blast: false,
        dash: false,
        skill: false,
        ultimate: false,
      });
      this.updateFighterPhysics(this.bot, dt, {
        left: false,
        right: false,
        up: false,
        down: false,
        melee: false,
        blast: false,
        dash: false,
        skill: false,
        ultimate: false,
      });
      this.updateEffects(dt);
      if (this.phaseTimer <= 0) {
        this.timeScale = 1;
        this.finishRound();
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.roundPhase === 'round_end') {
      this.phaseTimer -= rawDt;
      this.updateFighterPassive(this.player, dt);
      this.updateFighterPassive(this.bot, dt);
      this.updateEffects(dt);
      if (this.phaseTimer <= 0) {
        this.roundNumber += 1;
        this.resetRound(this.player.powerClass, this.bot.powerClass);
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.roundPhase === 'match_over') {
      this.updateFighterPassive(this.player, dt);
      this.updateFighterPassive(this.bot, dt);
      this.updateEffects(dt);
      return;
    }

    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      const playerPct = this.player.hp / this.player.maxHp;
      const botPct = this.bot.hp / this.bot.maxHp;
      this.triggerRoundKO(playerPct >= botPct ? this.bot : this.player, true);
      return;
    }

    const pIn = this.playerInput;
    const pEdges = {
      up: pIn.up && !this.prevPlayerUp,
      melee: pIn.melee && !this.prevPlayerMelee,
      blast: pIn.blast && !this.prevPlayerBlast,
      dash: pIn.dash && !this.prevPlayerDash,
      skill: pIn.skill && !this.prevPlayerSkill,
      ultimate: pIn.ultimate && !this.prevPlayerUltimate,
    };
    this.prevPlayerUp = pIn.up;
    this.prevPlayerMelee = pIn.melee;
    this.prevPlayerBlast = pIn.blast;
    this.prevPlayerDash = pIn.dash;
    this.prevPlayerSkill = pIn.skill;
    this.prevPlayerUltimate = pIn.ultimate;

    const bIn = this.botAI.computeInput(
      this.bot,
      this.player,
      this.projectiles,
      this.activePillars,
      this.difficulty,
      dt
    );
    const bEdges = {
      up: bIn.up && !this.prevBotUp,
      melee: bIn.melee && !this.prevBotMelee,
      blast: bIn.blast && !this.prevBotBlast,
      dash: bIn.dash && !this.prevBotDash,
      skill: bIn.skill && !this.prevBotSkill,
      ultimate: bIn.ultimate && !this.prevBotUltimate,
    };
    this.prevBotUp = bIn.up;
    this.prevBotMelee = bIn.melee;
    this.prevBotBlast = bIn.blast;
    this.prevBotDash = bIn.dash;
    this.prevBotSkill = bIn.skill;
    this.prevBotUltimate = bIn.ultimate;

    this.updateFighter(this.player, this.bot, pIn, pEdges, dt);
    this.updateFighter(this.bot, this.player, bIn, bEdges, dt);
    this.resolveFighterPushApart();

    this.updateObstacles(dt);
    this.updateProjectiles(dt);
    this.updateClones(dt);
    this.updateBeams(dt);
    this.updateEffects(dt);

    if (this.bot.hp <= 0) {
      this.triggerRoundKO(this.bot, false);
    } else if (this.player.hp <= 0) {
      this.triggerRoundKO(this.player, false);
    }

    this.emitHudThrottled(rawDt);
  }

  private updateAttractMode(dt: number): void {
    const pIn = this.demoPlayerAI.computeInput(
      this.player,
      this.bot,
      this.projectiles,
      this.activePillars,
      'challenger',
      dt
    );
    const bIn = this.botAI.computeInput(
      this.bot,
      this.player,
      this.projectiles,
      this.activePillars,
      'challenger',
      dt
    );

    this.updateFighter(
      this.player,
      this.bot,
      pIn,
      {
        up: pIn.up,
        melee: pIn.melee,
        blast: pIn.blast,
        dash: pIn.dash,
        skill: false,
        ultimate: false,
      },
      dt
    );
    this.updateFighter(
      this.bot,
      this.player,
      bIn,
      {
        up: bIn.up,
        melee: bIn.melee,
        blast: bIn.blast,
        dash: bIn.dash,
        skill: false,
        ultimate: false,
      },
      dt
    );
    this.resolveFighterPushApart();
    this.updateObstacles(dt);
    this.updateProjectiles(dt);
    this.updateClones(dt);
    this.updateBeams(dt);
    this.updateEffects(dt);

    if (this.player.hp < this.player.maxHp * 0.45) this.player.hp = this.player.maxHp;
    if (this.bot.hp < this.bot.maxHp * 0.45) this.bot.hp = this.bot.maxHp;
  }

  private triggerRoundKO(loser: Fighter, timeOut: boolean): void {
    loser.action = 'ko';
    loser.actionTimer = 99;
    loser.wallSlideDir = 0;
    loser.vx = -loser.facing * 360;
    loser.vy = -320;
    const winner = loser.id === 'bot' ? this.player : this.bot;
    winner.action = 'victory';
    winner.actionTimer = 99;
    winner.wallSlideDir = 0;

    this.roundPhase = 'ko_slowmo';
    this.phaseTimer = 1.15;
    this.timeScale = 0.24;
    this.hitStopTimer = 0.12;
    this.shakeIntensity = 22;
    this.screenFlashAlpha = 0.45;
    this.screenFlashColor = winner.coreColor;
    this.bannerText = timeOut ? 'TIME OVER' : 'K.O.!';
    this.bannerSubtext =
      winner.id === 'player' ? 'PLAYER DOMINATES' : `${this.botName.toUpperCase()} WINS ROUND`;

    this.spawnShockwave(loser.x, loser.y - 46, 210, winner.accentColor, 6);
    this.spawnBurst(loser.x, loser.y - 46, 36, winner.accentColor, 540);
    soundEngine.playKO();
    this.emitHud();
  }

  private finishRound(): void {
    const playerWonRound = this.bot.hp <= 0 || this.player.hp >= this.bot.hp;
    if (playerWonRound) {
      this.playerRoundsWon += 1;
      if (this.player.hp >= this.player.maxHp) {
        this.perfectRoundAchieved = true;
      }
    } else {
      this.botRoundsWon += 1;
    }

    const roundsNeeded = this.mode === 'tower' ? 1 : 2;

    if (this.playerRoundsWon >= roundsNeeded || this.botRoundsWon >= roundsNeeded) {
      this.roundPhase = 'match_over';
      const winner: 'player' | 'bot' =
        this.playerRoundsWon >= roundsNeeded ? 'player' : 'bot';

      if (winner === 'player') {
        soundEngine.playVictory();
      }

      const towerCfg =
        this.mode === 'tower' ? getTowerFloorConfig(this.towerFloor) : null;
      const coinsEarned =
        this.mode === 'tower'
          ? winner === 'player'
            ? towerCfg!.coinReward + (this.perfectRoundAchieved ? 25 : 0)
            : Math.round(towerCfg!.coinReward * 0.25)
          : 0;
      const statPointsEarned =
        this.mode === 'tower' && winner === 'player' ? towerCfg!.statPointsReward : 0;
      const skillPointsEarned =
        this.mode === 'tower' && winner === 'player' ? towerCfg!.skillPointsReward : 0;

      this.bannerText = winner === 'player' ? 'VICTORY' : 'DEFEATED';
      this.bannerSubtext = '';
      this.emitHud();

      this.callbacks.onMatchEnd({
        winner,
        mode: this.mode,
        playerRoundsWon: this.playerRoundsWon,
        botRoundsWon: this.botRoundsWon,
        towerFloor: this.towerFloor,
        coinsEarned,
        statPointsEarned,
        skillPointsEarned,
        maxCombo: this.maxComboAchieved,
        damageDealt: Math.round(this.totalDamageDealt),
        ultimatesUsed: this.ultimatesUsed,
        perfectRound: this.perfectRoundAchieved,
      });
    } else {
      this.roundPhase = 'round_end';
      this.phaseTimer = 1.45;
      this.bannerText = playerWonRound ? 'ROUND WON' : 'ROUND LOST';
      this.bannerSubtext = `SCORE ${this.playerRoundsWon} - ${this.botRoundsWon}`;
      this.emitHud();
    }
  }

  private updateFighterPassive(f: Fighter, dt: number): void {
    f.animTime += dt;
    f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 7);
    this.updateFighterPhysics(f, dt, {
      left: false,
      right: false,
      up: false,
      down: false,
      melee: false,
      blast: false,
      dash: false,
      skill: false,
      ultimate: false,
    });
    const pose = buildSkeletonPose(f.x, f.y, f.facing, f.action, 0.5, f.animTime, f.vy, f.scarfNodes);
    updateScarfPhysics(f.scarfNodes, pose.neck, f.facing, f.vx, f.vy, dt, this.arenaTime);
    this.decayAfterimages(f, dt);
  }

  private updateFighter(
    f: Fighter,
    opp: Fighter,
    input: InputState,
    edges: {
      up: boolean;
      melee: boolean;
      blast: boolean;
      dash: boolean;
      skill: boolean;
      ultimate: boolean;
    },
    dt: number
  ): void {
    const spec = CLASS_SPECS[f.powerClass];
    f.animTime += dt;
    f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 8);

    f.energy = Math.min(f.maxEnergy, f.energy + 3.2 * f.energyGainMult * dt);
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.blastCooldown > 0) f.blastCooldown = Math.max(0, f.blastCooldown - dt);
    if (f.novaCooldown > 0) f.novaCooldown = Math.max(0, f.novaCooldown - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.counterWindowTimer > 0) f.counterWindowTimer = Math.max(0, f.counterWindowTimer - dt);
    if (f.counterReadyCooldown > 0)
      f.counterReadyCooldown = Math.max(0, f.counterReadyCooldown - dt);
    if (f.platformDropTimer > 0) f.platformDropTimer = Math.max(0, f.platformDropTimer - dt);
    if (f.wallStickTimer > 0) f.wallStickTimer = Math.max(0, f.wallStickTimer - dt);
    if (f.wallAmbushTimer > 0) f.wallAmbushTimer = Math.max(0, f.wallAmbushTimer - dt);

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboStep = 0;
    }
    if (f.comboDisplayTimer > 0) {
      f.comboDisplayTimer -= dt;
      if (f.comboDisplayTimer <= 0) f.comboCount = 0;
    }

    // Hitstun handling
    if (f.hitstunTimer > 0) {
      f.hitstunTimer -= dt;
      f.wallSlideDir = 0;
      f.action = 'hitstun';
      if (f.hitstunTimer <= 0) {
        f.action = f.grounded ? 'idle' : 'fall';
      }
      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, false);
      return;
    }

    // Active Meteor Slam dive
    if (f.action === 'meteor_slam' && f.slamActive) {
      f.vy = 1320;
      f.vx *= 0.92;
      f.wallSlideDir = 0;
      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, true);
      if (Math.random() < 0.75) {
        this.spawnParticle(
          f.x + (Math.random() - 0.5) * 32,
          f.y - 36,
          (Math.random() - 0.5) * 140,
          -180 - Math.random() * 140,
          4 + Math.random() * 4,
          0.25,
          '#fb923c',
          0
        );
      }
      if (f.grounded) {
        f.slamActive = false;
        f.actionTimer = 0.24;
        f.actionDuration = 0.24;
        this.triggerMeteorSlamImpact(f, opp);
      }
      return;
    }

    // Active Ultimate execution
    if (f.action === 'ultimate') {
      f.actionTimer -= dt;
      f.vx *= 0.84;
      f.vy = Math.min(f.vy, 0);
      f.wallSlideDir = 0;
      this.updateUltimateSequence(f, opp, dt);
      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, true);
      if (f.actionTimer <= 0) {
        f.action = f.grounded ? 'idle' : 'fall';
      }
      return;
    }

    const isMelee =
      f.action === 'melee1' ||
      f.action === 'melee2' ||
      f.action === 'melee3' ||
      f.action === 'melee4';

    // Action lock timers
    if (f.actionTimer > 0) {
      f.actionTimer -= dt;
      const progress = 1 - f.actionTimer / Math.max(0.001, f.actionDuration);

      if (isMelee && !f.actionHitApplied && progress >= 0.32) {
        f.actionHitApplied = true;
        this.performMeleeHitCheck(f, opp);
      }

      if (isMelee && progress >= 0.55 && edges.melee && f.comboStep < 4) {
        this.startMeleeAttack(f, opp);
        this.updateFighterPhysics(f, dt, input);
        this.updateAfterimagesAndScarf(f, dt, true);
        return;
      }

      if (isMelee && edges.dash && f.dashCooldown <= 0) {
        this.performTeleportDash(f, opp);
        this.updateFighterPhysics(f, dt, input);
        this.updateAfterimagesAndScarf(f, dt, true);
        return;
      }

      if (f.actionTimer <= 0) {
        f.action = f.grounded ? 'idle' : 'fall';
      }

      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, isMelee || f.action === 'dash' || f.wallAmbushTimer > 0);
      return;
    }

    // Face away from wall when wall-hanging, otherwise face opponent when neutral
    if (f.wallSlideDir !== 0 && !f.grounded) {
      f.facing = (f.wallSlideDir * -1) as 1 | -1;
    } else if (f.grounded || Math.abs(f.vx) < 80) {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    // 1. Ultimate (I)
    if (edges.ultimate && f.energy >= f.maxEnergy) {
      f.wallSlideDir = 0;
      this.startUltimate(f, opp);
      return;
    }

    // 2. Learned Active Skill: Shockwave Nova (O)
    if (edges.skill && f.unlockedSkills.has('shockwave_nova') && f.novaCooldown <= 0) {
      f.wallSlideDir = 0;
      this.performShockwaveNova(f, opp);
      return;
    }

    // 3. Teleport Dash behind enemy (L)
    if (edges.dash && f.dashCooldown <= 0) {
      if (f.wallSlideDir !== 0 && f.unlockedSkills.has('wall_ambush')) {
        f.wallAmbushTimer = 0.65;
      }
      f.wallSlideDir = 0;
      this.performTeleportDash(f, opp);
      return;
    }

    // 4. Energy Blast Projectile (K)
    if (edges.blast && f.blastCooldown <= 0) {
      f.wallSlideDir = 0;
      this.performEnergyBlast(f, opp);
      return;
    }

    // 5. Melee Attack / Wall-Kick Ambush / Solar Meteor Slam (J)
    if (edges.melee) {
      if (f.wallSlideDir !== 0 && !f.grounded) {
        // Wall-Kick Dive straight off the wall toward the arena/opponent!
        const launchDir = (f.wallSlideDir * -1) as 1 | -1;
        f.wallSlideDir = 0;
        f.facing = launchDir;
        f.vx = launchDir * 640 * f.speedMult;
        f.vy = -240;
        if (f.unlockedSkills.has('wall_ambush')) {
          f.wallAmbushTimer = 0.65;
          this.spawnFloatingText(f.x, f.y - 94, 'WALL AMBUSH!', '#fde047', 1.05);
        }
        this.spawnShockwave(f.x, f.y - 46, 56, '#fde047', 3.5);
        this.startMeleeAttack(f, opp);
        return;
      }
      if (f.powerClass === 'solar' && !f.grounded && f.y < GROUND_Y - 55) {
        this.startMeteorSlam(f);
      } else {
        this.startMeleeAttack(f, opp);
      }
      return;
    }

    // 6. Drop through elevated platform (Down + Jump)
    if (input.down && edges.up && f.onPlatform) {
      f.platformDropTimer = 0.24;
      f.grounded = false;
      f.onPlatform = false;
      f.y += 6;
      f.vy = 180;
      f.action = 'fall';
      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, false);
      return;
    }

    // 7. Block / Shield (S / Down)
    if (input.down && f.grounded) {
      if (f.action !== 'block') {
        f.blockHoldTime = 0;
        if (f.powerClass === 'shadow' && f.counterReadyCooldown <= 0) {
          f.counterWindowTimer = 0.48;
          f.counterReadyCooldown = 2.4;
          this.spawnShockwave(f.x, f.y - 46, 56, '#e879f9', 3);
        }
      }
      f.blockHoldTime += dt;
      f.action = 'block';
      f.vx *= Math.max(0, 1 - 16 * dt);
      this.updateFighterPhysics(f, dt, input);
      this.updateAfterimagesAndScarf(f, dt, false);
      return;
    }

    // 8. Wall-Jump OR Ground/Air Jump (W / Up)
    if (edges.up) {
      if (f.wallSlideDir !== 0 && !f.grounded) {
        // Crisp Wall-Jump launching away from wall!
        const pushDir = (f.wallSlideDir * -1) as 1 | -1;
        const skyBoost = f.unlockedSkills.has('triple_jump') ? 1.15 : 1;
        f.vx = pushDir * WALL_JUMP_VX * f.speedMult * skyBoost;
        f.vy = WALL_JUMP_VY * f.jumpMult;
        f.facing = pushDir;
        f.wallSlideDir = 0;
        f.wallStickTimer = 0;
        f.jumpsLeft = Math.max(1, f.maxJumps - 1);
        f.action = 'jump';
        soundEngine.playWallJump();
        this.spawnShockwave(f.x - pushDir * 12, f.y - 42, 48, f.accentColor, 3);
        this.spawnBurst(f.x - pushDir * 12, f.y - 42, 12, f.coreColor, 240);
        this.pushAfterimage(f);
      } else if (f.jumpsLeft > 0) {
        const isDouble = !f.grounded;
        f.vy = (isDouble ? DOUBLE_JUMP_VELOCITY : JUMP_VELOCITY) * f.jumpMult;
        f.grounded = false;
        f.onPlatform = false;
        f.jumpsLeft -= 1;
        f.action = 'jump';
        soundEngine.playJump(isDouble);
        if (isDouble) {
          this.spawnShockwave(f.x, f.y - 8, 42, f.accentColor, 3);
          this.spawnBurst(f.x, f.y - 6, 10, f.coreColor, 200);
          this.pushAfterimage(f);
        } else {
          this.spawnBurst(f.x, f.y, 6, '#94a3b8', 130);
        }
      }
    }

    // 9. Horizontal Movement
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const accel = f.grounded ? MOVE_ACCEL : AIR_ACCEL;
    if (moveDir !== 0) {
      // Allow gently peeling away from wall-hang if pressing opposite direction
      if (f.wallSlideDir !== 0 && moveDir === -f.wallSlideDir) {
        f.wallSlideDir = 0;
        f.wallStickTimer = 0;
      }
      f.vx += moveDir * accel * dt;
      const maxSpd = spec.speed * f.speedMult;
      if (Math.abs(f.vx) > maxSpd) {
        f.vx = Math.sign(f.vx) * maxSpd;
      }
      if (f.wallSlideDir === 0) {
        f.facing = moveDir > 0 ? 1 : -1;
      }
    } else {
      const friction = f.grounded ? GROUND_FRICTION : AIR_FRICTION;
      f.vx *= Math.max(0, 1 - friction * dt);
      if (Math.abs(f.vx) < 8) f.vx = 0;
    }

    this.updateFighterPhysics(f, dt, input);

    if (f.grounded) {
      f.action = Math.abs(f.vx) > 40 ? 'run' : 'idle';
    } else if (f.wallSlideDir !== 0) {
      f.action = 'wall_hang';
    } else {
      f.action = f.vy < 0 ? 'jump' : 'fall';
    }

    this.updateAfterimagesAndScarf(
      f,
      dt,
      Math.abs(f.vx) > 390 || (!f.grounded && f.wallSlideDir === 0) || f.wallAmbushTimer > 0
    );
  }

  private updateFighterPhysics(f: Fighter, dt: number, input: InputState): void {
    const prevX = f.x;
    const prevY = f.y;

    // Gravity (heavily damped while hanging/sliding on a wall!)
    if (f.wallSlideDir !== 0 && !f.grounded) {
      const holdingIntoWall =
        (f.wallSlideDir === -1 && input.left) || (f.wallSlideDir === 1 && input.right);
      f.vy += GRAVITY * (holdingIntoWall ? 0.14 : 0.32) * dt;
      const maxSlide = holdingIntoWall ? 45 : WALL_SLIDE_MAX_VY;
      if (f.vy > maxSlide) f.vy = maxSlide;
      if (Math.random() < 0.28) {
        this.spawnParticle(
          f.x + f.wallSlideDir * 14,
          f.y - 54,
          -f.wallSlideDir * 30,
          -20,
          2,
          0.22,
          f.coreColor,
          80
        );
      }
    } else {
      f.vy += GRAVITY * dt;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    let landed = false;
    let onPlatform = false;
    let touchingWall: -1 | 0 | 1 = 0;

    // 1. Solid Arena Floor
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      landed = true;
    }

    // 2. Elevated One-Way Breakable Floating Platforms
    if (!landed && f.vy >= 0 && f.platformDropTimer <= 0) {
      for (const plat of this.activePlatforms) {
        if (plat.broken) continue;
        const withinX = f.x >= plat.x - 14 && f.x <= plat.x + plat.w + 14;
        if (withinX && prevY <= plat.y + 8 && f.y >= plat.y) {
          f.y = plat.y;
          f.vy = 0;
          landed = true;
          onPlatform = true;
          break;
        }
      }
    }

    // 3. Solid Breakable Obstacle Pillars (can stand on top, collide horizontally, AND wall-hang on sides!)
    const halfBody = 18;
    for (const pl of this.activePillars) {
      if (pl.broken) continue;
      // Landing on top of pillar
      if (
        !landed &&
        f.vy >= 0 &&
        f.x + halfBody > pl.x &&
        f.x - halfBody < pl.x + pl.w &&
        prevY <= pl.y + 10 &&
        f.y >= pl.y
      ) {
        f.y = pl.y;
        f.vy = 0;
        landed = true;
        onPlatform = false;
        continue;
      }

      // Horizontal collision with pillar sides
      const overlapsY = f.y > pl.y + 8 && f.y - 84 < pl.y + pl.h;
      if (overlapsY) {
        if (prevX <= pl.x - halfBody + 4 && f.x + halfBody > pl.x) {
          f.x = pl.x - halfBody;
          f.vx = Math.min(0, f.vx);
          if (!landed && f.y < GROUND_Y - 22 && f.vy > -260) {
            if (input.right || f.wallStickTimer > 0) {
              touchingWall = 1; // wall is to fighter's right
            }
          }
        } else if (prevX >= pl.x + pl.w + halfBody - 4 && f.x - halfBody < pl.x + pl.w) {
          f.x = pl.x + pl.w + halfBody;
          f.vx = Math.max(0, f.vx);
          if (!landed && f.y < GROUND_Y - 22 && f.vy > -260) {
            if (input.left || f.wallStickTimer > 0) {
              touchingWall = -1; // wall is to fighter's left
            }
          }
        }
      }
    }

    // 4. Outer Left & Right Arena Climbable Walls
    if (f.x <= ARENA_LEFT) {
      f.x = ARENA_LEFT;
      f.vx = Math.max(0, f.vx);
      if (!landed && f.y < GROUND_Y - 26 && f.vy > -280) {
        if (input.left || f.wallStickTimer > 0) {
          touchingWall = -1;
        }
      }
    } else if (f.x >= ARENA_RIGHT) {
      f.x = ARENA_RIGHT;
      f.vx = Math.min(0, f.vx);
      if (!landed && f.y < GROUND_Y - 26 && f.vy > -280) {
        if (input.right || f.wallStickTimer > 0) {
          touchingWall = 1;
        }
      }
    }

    // Ceiling clamp so high jump pads + triple jump never leave canvas
    if (f.y < 115) {
      f.y = 115;
      f.vy = Math.max(0, f.vy);
    }

    // 5. Energy Jump-Pads
    for (const pad of this.arena.jumpPads) {
      if (
        f.x >= pad.x - 10 &&
        f.x <= pad.x + pad.w + 10 &&
        f.y >= pad.y - 6 &&
        f.y <= GROUND_Y + 6 &&
        f.vy >= -50
      ) {
        f.vy = pad.boostVy;
        f.y = pad.y - 10;
        landed = false;
        onPlatform = false;
        f.jumpsLeft = f.maxJumps;
        soundEngine.playJumpPad();
        this.spawnShockwave(pad.x + pad.w * 0.5, pad.y, 72, this.arena.accentColor, 4);
        this.spawnBurst(pad.x + pad.w * 0.5, pad.y, 16, this.arena.accentColor, 340);
      }
    }

    f.grounded = landed;
    f.onPlatform = onPlatform;

    if (landed) {
      f.jumpsLeft = f.maxJumps;
      f.wallSlideDir = 0;
      f.wallStickTimer = 0;
    } else if (touchingWall !== 0 && f.action !== 'hitstun' && f.action !== 'ko') {
      f.wallSlideDir = touchingWall;
      f.wallStickTimer = 0.24;
      f.facing = (touchingWall * -1) as 1 | -1;
      // Refresh at least 1 jump while hanging on a wall
      f.jumpsLeft = Math.max(f.jumpsLeft, 1);
    } else {
      f.wallSlideDir = 0;
    }
  }

  private resolveFighterPushApart(): void {
    const dx = this.bot.x - this.player.x;
    const dy = Math.abs(this.bot.y - this.player.y);
    const minDist = 42;
    if (dy < 75 && Math.abs(dx) < minDist) {
      const push = (minDist - Math.abs(dx)) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      this.player.x = Math.max(ARENA_LEFT, this.player.x - sign * push);
      this.bot.x = Math.min(ARENA_RIGHT, this.bot.x + sign * push);
    }
  }

  private performShockwaveNova(f: Fighter, opp: Fighter): void {
    f.action = 'nova_burst';
    f.actionDuration = 0.28;
    f.actionTimer = 0.28;
    f.novaCooldown = f.novaMaxCooldown;
    f.invulnTimer = 0.22;

    const cx = f.x;
    const cy = f.y - 46;
    const radius = 195;

    soundEngine.playNovaBurst();
    this.shakeIntensity = Math.max(this.shakeIntensity, 14);
    this.spawnShockwave(cx, cy, radius, '#38bdf8', 6);
    this.spawnShockwave(cx, cy, radius * 0.65, '#fde047', 4);
    this.spawnBurst(cx, cy, 26, '#38bdf8', 460);
    this.spawnFloatingText(cx, cy - 60, 'SHOCKWAVE NOVA!', '#38bdf8', 1.1);

    // Reflect enemy projectiles inside radius!
    for (const p of this.projectiles) {
      if (p.ownerId === f.id) continue;
      const dist = Math.hypot(p.x - cx, p.y - cy);
      if (dist <= radius + p.radius) {
        p.ownerId = f.id;
        p.vx = -p.vx * 1.35;
        p.vy = -p.vy;
        p.color = f.coreColor;
        p.accentColor = '#fde047';
        p.life = Math.max(p.life, 1.0);
        this.spawnFloatingText(p.x, p.y - 26, 'REFLECTED!', '#fde047', 1.0);
        soundEngine.playClash();
      }
    }

    // Blast & knock back opponent if in range
    const distOpp = Math.hypot(opp.x - cx, opp.y - 46 - cy);
    if (distOpp <= radius) {
      const dir = opp.x >= cx ? 1 : -1;
      const dmg = Math.round(18 * f.blastMult);
      this.applyDamage(f, opp, dmg, dir * 560, -340, 0.075, true, 'projectile');
    }

    // Shockwave cracks nearby breakable pillars & platforms
    this.damageNearbyObstacles(cx, cy, radius, Math.round(34 * f.blastMult));
  }

  private startMeleeAttack(f: Fighter, opp: Fighter): void {
    f.facing = opp.x >= f.x ? 1 : -1;
    f.comboStep = (f.comboStep % 4) + 1;
    f.comboResetTimer = 0.72;
    f.actionHitApplied = false;

    const speedBonus = f.powerClass === 'lightning' ? 0.8 : 1;
    const durations = [0.22, 0.25, 0.29, 0.36];
    const actions: Fighter['action'][] = ['melee1', 'melee2', 'melee3', 'melee4'];

    f.action = actions[f.comboStep - 1];
    f.actionDuration = durations[f.comboStep - 1] * speedBonus;
    f.actionTimer = f.actionDuration;

    if (Math.abs(f.vx) < 350) {
      f.vx = f.facing * (f.comboStep === 4 ? 320 : 210);
    }
    if (f.comboStep === 4 && f.grounded) {
      f.vy = -210;
      f.grounded = false;
      f.onPlatform = false;
    }
    this.pushAfterimage(f);
    soundEngine.playWhoosh(0.85 + f.comboStep * 0.14);
  }

  private performMeleeHitCheck(attacker: Fighter, defender: Fighter): void {
    const reach = attacker.comboStep >= 3 || attacker.wallAmbushTimer > 0 ? 104 : 84;
    const hitX = attacker.x + attacker.facing * (reach * 0.58);
    const dx = Math.abs(defender.x - hitX);
    const dy = Math.abs(defender.y - 46 - (attacker.y - 46));

    if (dx <= reach * 0.68 && dy <= 82) {
      const spec = CLASS_SPECS[attacker.powerClass];
      const stepMult = [1, 1.15, 1.35, 1.75][attacker.comboStep - 1] ?? 1;
      const isAmbush = attacker.wallAmbushTimer > 0;
      const ambushMult = isAmbush ? 1.55 : 1;
      if (isAmbush) attacker.wallAmbushTimer = 0;

      const dmg = Math.round(spec.meleeDamage * stepMult * attacker.damageMult * ambushMult);
      const isFinisher = attacker.comboStep === 4 || isAmbush;
      const isChainLightning =
        attacker.powerClass === 'lightning' && attacker.comboStep >= 3;

      const kbX = attacker.facing * (isFinisher ? 520 : 210);
      const kbY = isFinisher ? -380 : -90;

      const hitLanded = this.applyDamage(
        attacker,
        defender,
        dmg,
        kbX,
        kbY,
        isFinisher ? 0.085 : 0.04,
        isFinisher,
        'melee'
      );

      if (hitLanded && isAmbush) {
        this.spawnShockwave(defender.x, defender.y - 48, 120, '#fde047', 5);
        this.spawnFloatingText(defender.x, defender.y - 114, 'CRIT AMBUSH!', '#fde047', 1.15);
      }

      if (hitLanded && isChainLightning) {
        this.spawnLightningArc(
          attacker.x + attacker.facing * 24,
          attacker.y - 52,
          defender.x,
          defender.y - 48,
          '#facc15',
          3.4
        );
        this.spawnLightningArc(
          defender.x,
          defender.y - 110,
          defender.x,
          defender.y - 40,
          '#38bdf8',
          2.6
        );
        soundEngine.playHit(isFinisher, true);
      }
    }

    // Melee strikes can chip & smash through nearby breakable cover pillars or floating platforms
    const meleeObsDmg = Math.round(
      CLASS_SPECS[attacker.powerClass].meleeDamage *
        (attacker.comboStep >= 3 ? 1.45 : 0.85) *
        attacker.damageMult
    );
    this.damageNearbyObstacles(hitX, attacker.y - 44, attacker.comboStep >= 3 ? 58 : 44, meleeObsDmg);
  }

  private startMeteorSlam(f: Fighter): void {
    f.action = 'meteor_slam';
    f.slamActive = true;
    f.actionDuration = 0.55;
    f.actionTimer = 0.55;
    f.vx = f.facing * 180;
    f.vy = 1150;
    soundEngine.playBlast('solar');
    this.spawnShockwave(f.x, f.y - 44, 60, '#fb923c', 4);
  }

  private triggerMeteorSlamImpact(attacker: Fighter, defender: Fighter): void {
    this.shakeIntensity = 18;
    this.floorPulse = 1;
    soundEngine.playExplosion(true);
    this.spawnShockwave(attacker.x, attacker.y - 4, 195, '#fb923c', 6);
    this.spawnShockwave(attacker.x, attacker.y - 4, 130, '#fde047', 4);
    this.spawnBurst(attacker.x, attacker.y - 8, 32, '#fb923c', 480);
    this.spawnBurst(attacker.x, attacker.y - 8, 18, '#fde047', 340);

    const dist = Math.abs(defender.x - attacker.x);
    const dy = Math.abs(attacker.y - defender.y);
    if (dist < 195 && dy < 140) {
      const dmg = Math.round(28 * attacker.damageMult);
      const dir = defender.x >= attacker.x ? 1 : -1;
      this.applyDamage(attacker, defender, dmg, dir * 480, -480, 0.095, true, 'melee');
      this.spawnFloatingText(defender.x, defender.y - 102, 'METEOR SLAM!', '#fde047', 1.15);
    }

    // Meteor slam heavily shatters platforms and cover pillars around impact
    this.damageNearbyObstacles(attacker.x, attacker.y - 6, 175, Math.round(52 * attacker.damageMult));
  }

  private performEnergyBlast(f: Fighter, opp: Fighter): void {
    const spec = CLASS_SPECS[f.powerClass];
    f.facing = opp.x >= f.x ? 1 : -1;
    f.action = 'blast';
    f.actionDuration = 0.28;
    f.actionTimer = 0.28;
    f.blastCooldown = f.blastMaxCooldown;
    f.vx = -f.facing * 120;

    const spawnX = f.x + f.facing * 38;
    const spawnY = f.y - 54;
    const dmg = Math.round(spec.blastDamage * f.blastMult);
    const hasTwinCast = f.unlockedSkills.has('twin_cast');

    soundEngine.playBlast(f.powerClass);
    this.spawnBurst(spawnX, spawnY, 10, f.accentColor, 220);

    if (f.powerClass === 'lightning') {
      const shots = hasTwinCast ? [-95, 95] : [0];
      shots.forEach((vyOffset, idx) => {
        this.projectiles.push({
          id: this.nextEntityId++,
          ownerId: f.id,
          powerClass: 'lightning',
          kind: 'lightning_bolt',
          x: spawnX,
          y: spawnY + (idx === 1 ? -12 : 0),
          vx: f.facing * 980,
          vy: vyOffset,
          radius: 14,
          damage: hasTwinCast ? Math.round(dmg * 0.72) : dmg,
          knockbackX: f.facing * 270,
          knockbackY: -120,
          life: 1.1,
          maxLife: 1.1,
          color: f.coreColor,
          accentColor: '#facc15',
          hitIds: new Set(),
          trail: [],
        });
      });
    } else if (f.powerClass === 'solar') {
      this.projectiles.push({
        id: this.nextEntityId++,
        ownerId: f.id,
        powerClass: 'solar',
        kind: 'solar_fireball',
        x: spawnX,
        y: spawnY,
        vx: f.facing * 620,
        vy: 0,
        radius: 28,
        damage: dmg,
        knockbackX: f.facing * 440,
        knockbackY: -260,
        life: 1.6,
        maxLife: 1.6,
        color: '#f97316',
        accentColor: '#fef08a',
        hitIds: new Set(),
        trail: [],
      });
      if (hasTwinCast) {
        this.projectiles.push({
          id: this.nextEntityId++,
          ownerId: f.id,
          powerClass: 'solar',
          kind: 'solar_fireball',
          x: spawnX,
          y: spawnY - 22,
          vx: f.facing * 520,
          vy: -135,
          radius: 19,
          damage: Math.round(dmg * 0.6),
          knockbackX: f.facing * 320,
          knockbackY: -200,
          life: 1.5,
          maxLife: 1.5,
          color: '#fb923c',
          accentColor: '#fde047',
          hitIds: new Set(),
          trail: [],
        });
      }
    } else {
      const count = hasTwinCast ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.projectiles.push({
          id: this.nextEntityId++,
          ownerId: f.id,
          powerClass: 'shadow',
          kind: 'void_singularity',
          x: spawnX + (i === 1 ? f.facing * 28 : 0),
          y: spawnY + (i === 1 ? -46 : 0),
          vx: f.facing * (i === 1 ? 540 : 420),
          vy: i === 1 ? -40 : 0,
          radius: i === 1 ? 18 : 22,
          damage: Math.round(dmg * (hasTwinCast ? 0.32 : 0.4)),
          knockbackX: f.facing * 80,
          knockbackY: -120,
          life: 2.35,
          maxLife: 2.35,
          color: '#7c3aed',
          accentColor: '#e879f9',
          hitIds: new Set(),
          pullRadius: 235,
          pullStrength: 680,
          tickTimer: 0.25,
          trail: [],
        });
      }
    }
  }

  private performTeleportDash(f: Fighter, opp: Fighter): void {
    const startX = f.x;
    const startY = f.y;

    if (f.powerClass === 'shadow') {
      this.clones.push({
        id: this.nextEntityId++,
        ownerId: f.id,
        x: startX,
        y: startY,
        vx: f.facing * 440,
        vy: 0,
        facing: opp.x >= startX ? 1 : -1,
        life: 0.85,
        maxLife: 0.85,
        attacked: false,
        color: '#a78bfa',
        accentColor: '#e879f9',
        animTime: 0,
        action: 'dash',
      });
    }

    for (let i = 0; i < 4; i++) {
      this.pushAfterimage(f);
    }

    const behindDir = opp.x >= f.x ? 1 : -1;
    let targetX = opp.x + behindDir * 78;
    if (targetX < ARENA_LEFT + 16 || targetX > ARENA_RIGHT - 16) {
      targetX = opp.x - behindDir * 78;
    }
    targetX = Math.max(ARENA_LEFT + 10, Math.min(ARENA_RIGHT - 10, targetX));
    const targetY = opp.y;

    if (f.powerClass === 'lightning') {
      this.spawnLightningArc(startX, startY - 46, targetX, targetY - 46, '#38bdf8', 4);
      this.spawnLightningArc(startX, startY - 38, targetX, targetY - 52, '#facc15', 2.4);
    } else {
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const px = startX + ((targetX - startX) * i) / steps;
        const py = startY + ((targetY - startY) * i) / steps;
        this.spawnParticle(
          px,
          py - 44 + (Math.random() - 0.5) * 26,
          (Math.random() - 0.5) * 90,
          (Math.random() - 0.5) * 90,
          4 + Math.random() * 3,
          0.26,
          f.accentColor,
          0
        );
      }
    }

    f.x = targetX;
    f.y = targetY;
    f.facing = opp.x >= f.x ? 1 : -1;
    f.vx = f.facing * 180;
    f.vy = Math.min(0, f.vy * 0.35);
    f.action = 'dash';
    f.actionDuration = f.powerClass === 'lightning' ? 0.12 : 0.16;
    f.actionTimer = f.actionDuration;
    f.invulnTimer = 0.22;
    f.dashCooldown = f.dashMaxCooldown;

    this.spawnShockwave(startX, startY - 46, 48, f.coreColor, 3);
    this.spawnShockwave(f.x, f.y - 46, 56, f.accentColor, 3.5);
    soundEngine.playDash();

    if (f.powerClass === 'lightning' && Math.abs(opp.x - f.x) < 110 && Math.abs(opp.y - f.y) < 85) {
      this.applyDamage(f, opp, Math.round(6 * f.damageMult), f.facing * 120, -60, 0.03, false, 'melee');
    }
  }

  private startUltimate(f: Fighter, opp: Fighter): void {
    f.energy = 0;
    f.facing = opp.x >= f.x ? 1 : -1;
    f.action = 'ultimate';
    f.actionDuration = 1.15;
    f.actionTimer = 1.15;
    f.invulnTimer = 0.95;
    f.ultimatePhase = 0;
    f.ultimateTargetX = opp.x;
    f.vx = 0;
    f.vy = 0;

    if (f.id === 'player') {
      this.ultimatesUsed += 1;
    }

    this.hitStopTimer = 0.08;
    this.shakeIntensity = 12;
    this.screenFlashAlpha = 0.32;
    this.screenFlashColor = f.accentColor;
    this.spawnShockwave(f.x, f.y - 46, 150, f.accentColor, 5);
    this.spawnFloatingText(
      f.x,
      f.y - 110,
      f.powerClass === 'lightning'
        ? 'TEMPEST RAIL-STORM!'
        : f.powerClass === 'solar'
          ? 'SUPERNOVA BEAM!'
          : 'EVENT HORIZON!',
      f.accentColor,
      1.25
    );
    soundEngine.playUltimateCharge();
  }

  private updateUltimateSequence(f: Fighter, opp: Fighter, dt: number): void {
    const elapsed = f.actionDuration - f.actionTimer;

    if (elapsed < 0.32) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 60;
      this.spawnParticle(
        f.x + Math.cos(angle) * dist,
        f.y - 48 + Math.sin(angle) * dist,
        -Math.cos(angle) * 260,
        -Math.sin(angle) * 260,
        3.5,
        0.24,
        f.accentColor,
        0
      );
      return;
    }

    const spec = CLASS_SPECS[f.powerClass];
    const ultTotalDmg = spec.ultDamage * f.blastMult;

    if (f.powerClass === 'solar' && f.ultimatePhase === 0) {
      f.ultimatePhase = 1;
      soundEngine.playUltimateBeam();
      this.shakeIntensity = 24;
      this.floorPulse = 1;
      this.beams.push({
        id: this.nextEntityId++,
        ownerId: f.id,
        powerClass: 'solar',
        x: f.x + f.facing * 36,
        y: f.y - 52,
        facing: f.facing,
        width: 82,
        length: ARENA_WIDTH,
        life: 0.72,
        maxLife: 0.72,
        damagePerTick: Math.round(ultTotalDmg / 6),
        tickTimer: 0,
        color: '#fb923c',
        accentColor: '#fef08a',
        kind: 'plasma_beam',
      });
    } else if (f.powerClass === 'lightning') {
      if (f.ultimatePhase === 0) {
        f.ultimatePhase = 1;
        soundEngine.playUltimateBeam();
        this.shakeIntensity = 18;
        const offsets = [-110, 0, 110];
        offsets.forEach((off) => {
          const strikeX = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, opp.x + off));
          this.spawnLightningArc(strikeX, 20, strikeX, GROUND_Y, '#facc15', 7);
          this.spawnLightningArc(strikeX + 12, 20, strikeX - 10, GROUND_Y, '#38bdf8', 4);
          this.spawnShockwave(strikeX, GROUND_Y - 6, 95, '#38bdf8', 4);
          this.spawnBurst(strikeX, GROUND_Y - 12, 16, '#facc15', 380);
          if (Math.abs(opp.x - strikeX) < 75) {
            this.applyDamage(
              f,
              opp,
              Math.round(ultTotalDmg * 0.25),
              f.facing * 120,
              -240,
              0.04,
              false,
              'ultimate'
            );
          }
        });
      } else if (f.ultimatePhase === 1 && elapsed >= 0.58) {
        f.ultimatePhase = 2;
        this.shakeIntensity = 22;
        soundEngine.playUltimateBeam();
        this.beams.push({
          id: this.nextEntityId++,
          ownerId: f.id,
          powerClass: 'lightning',
          x: f.x + f.facing * 32,
          y: f.y - 52,
          facing: f.facing,
          width: 58,
          length: ARENA_WIDTH,
          life: 0.48,
          maxLife: 0.48,
          damagePerTick: Math.round((ultTotalDmg * 0.6) / 4),
          tickTimer: 0,
          color: '#38bdf8',
          accentColor: '#facc15',
          kind: 'thunder_rail',
        });
      }
    } else if (f.powerClass === 'shadow') {
      if (f.ultimatePhase === 0) {
        f.ultimatePhase = 1;
        f.ultimateTargetX = opp.x;
        soundEngine.playBlast('shadow');
        this.shakeIntensity = 16;

        this.projectiles.push({
          id: this.nextEntityId++,
          ownerId: f.id,
          powerClass: 'shadow',
          kind: 'void_singularity',
          x: opp.x,
          y: opp.y - 70,
          vx: 0,
          vy: 0,
          radius: 46,
          damage: Math.round(ultTotalDmg * 0.14),
          knockbackX: 0,
          knockbackY: -60,
          life: 0.72,
          maxLife: 0.72,
          color: '#6d28d9',
          accentColor: '#e879f9',
          hitIds: new Set(),
          pullRadius: 420,
          pullStrength: 1300,
          tickTimer: 0.16,
          trail: [],
        });

        [-130, 130].forEach((offset) => {
          const cx = Math.max(ARENA_LEFT + 20, Math.min(ARENA_RIGHT - 20, opp.x + offset));
          const cfacing: 1 | -1 = offset < 0 ? 1 : -1;
          this.clones.push({
            id: this.nextEntityId++,
            ownerId: f.id,
            x: cx,
            y: opp.y,
            vx: cfacing * 580,
            vy: 0,
            facing: cfacing,
            life: 0.65,
            maxLife: 0.65,
            attacked: false,
            color: '#c084fc',
            accentColor: '#f0abfc',
            animTime: 0,
            action: 'melee3',
          });
        });
      } else if (f.ultimatePhase === 1 && elapsed >= 0.82) {
        f.ultimatePhase = 2;
        soundEngine.playExplosion(true);
        this.shakeIntensity = 26;
        this.screenFlashAlpha = 0.4;
        this.screenFlashColor = '#e879f9';
        this.spawnShockwave(f.ultimateTargetX, opp.y - 60, 290, '#e879f9', 7);
        this.spawnShockwave(f.ultimateTargetX, opp.y - 60, 200, '#7c3aed', 5);
        this.spawnBurst(f.ultimateTargetX, opp.y - 60, 44, '#e879f9', 620);
        this.damageNearbyObstacles(f.ultimateTargetX, opp.y - 60, 240, 60);

        if (Math.abs(opp.x - f.ultimateTargetX) < 260) {
          const dir = opp.x >= f.ultimateTargetX ? 1 : -1;
          this.applyDamage(
            f,
            opp,
            Math.round(ultTotalDmg * 0.52),
            dir * 520,
            -440,
            0.1,
            true,
            'ultimate'
          );
        }
      }
    }
    void dt;
  }

  private applyDamage(
    attacker: Fighter,
    defender: Fighter,
    rawDamage: number,
    kbX: number,
    kbY: number,
    hitStop: number,
    heavy: boolean,
    source: 'melee' | 'projectile' | 'ultimate'
  ): boolean {
    if (defender.action === 'ko') return false;
    if (defender.invulnTimer > 0) return false;

    const isBlocking =
      defender.action === 'block' &&
      (source === 'ultimate' || defender.facing !== Math.sign(kbX) || Math.abs(kbX) < 10);

    // Shadow Void Counter-Shield
    if (
      defender.action === 'block' &&
      defender.powerClass === 'shadow' &&
      defender.counterWindowTimer > 0 &&
      source !== 'ultimate'
    ) {
      defender.counterWindowTimer = 0;
      defender.energy = Math.min(defender.maxEnergy, defender.energy + 22);
      this.hitStopTimer = 0.095;
      this.shakeIntensity = 15;
      this.screenFlashAlpha = 0.28;
      this.screenFlashColor = '#e879f9';
      soundEngine.playBlock(true);

      this.spawnShockwave(defender.x, defender.y - 46, 130, '#e879f9', 5);
      this.spawnBurst(defender.x, defender.y - 46, 22, '#e879f9', 380);
      this.spawnFloatingText(defender.x, defender.y - 102, 'VOID COUNTER!', '#e879f9', 1.2);

      const counterDmg = Math.round(
        (16 + (defender.id === 'player' && this.mode === 'tower' ? this.upgrades.aegis * 4 : 0)) *
          defender.damageMult
      );
      attacker.hp = Math.max(0, attacker.hp - counterDmg);
      attacker.hitstunTimer = 0.48;
      attacker.action = 'hitstun';
      attacker.vx = -attacker.facing * 420;
      attacker.vy = -220;
      this.spawnFloatingText(attacker.x, attacker.y - 84, `-${counterDmg}`, '#e879f9', 1.15);

      defender.action = 'counter_strike';
      defender.actionDuration = 0.22;
      defender.actionTimer = 0.22;
      return false;
    }

    if (isBlocking) {
      const reduced = Math.max(2, Math.round(rawDamage * (1 - defender.shieldReduction)));
      defender.hp = Math.max(0, defender.hp - reduced);
      defender.vx = kbX * 0.28;
      defender.energy = Math.min(defender.maxEnergy, defender.energy + 7 * defender.energyGainMult);
      attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 4 * attacker.energyGainMult);

      soundEngine.playBlock(false);
      this.spawnShockwave(defender.x + defender.facing * 18, defender.y - 46, 52, defender.coreColor, 3);
      this.spawnBurst(defender.x + defender.facing * 18, defender.y - 46, 10, '#cbd5e1', 210);
      this.spawnFloatingText(defender.x, defender.y - 88, `BLOCKED -${reduced}`, '#94a3b8', 0.85);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.03);
      return false;
    }

    // Unblocked hit
    const finalDmg = Math.max(1, Math.round(rawDamage));
    defender.hp = Math.max(0, defender.hp - finalDmg);

    // Learnable Skill: Aether Second Wind (survives fatal damage once per match!)
    if (
      defender.hp <= 0 &&
      defender.unlockedSkills.has('second_wind') &&
      !defender.secondWindUsed
    ) {
      defender.secondWindUsed = true;
      defender.hp = Math.round(defender.maxHp * 0.3);
      defender.energy = Math.min(defender.maxEnergy, defender.energy + 50);
      defender.invulnTimer = 0.85;
      defender.hitstunTimer = 0;
      defender.action = 'nova_burst';
      defender.actionDuration = 0.35;
      defender.actionTimer = 0.35;

      // Blast attacker back!
      const pushDir = attacker.x >= defender.x ? 1 : -1;
      attacker.vx = pushDir * 620;
      attacker.vy = -380;
      attacker.hitstunTimer = 0.45;
      attacker.action = 'hitstun';

      this.hitStopTimer = 0.12;
      this.shakeIntensity = 22;
      this.screenFlashAlpha = 0.42;
      this.screenFlashColor = '#fde047';
      this.spawnShockwave(defender.x, defender.y - 46, 260, '#fde047', 7);
      this.spawnBurst(defender.x, defender.y - 46, 36, '#22d3ee', 540);
      this.spawnFloatingText(defender.x, defender.y - 108, 'SECOND WIND!', '#fde047', 1.3);
      soundEngine.playSecondWind();
      return true;
    }

    defender.vx = kbX;
    defender.vy = kbY;
    if (kbY < -80) {
      defender.grounded = false;
      defender.onPlatform = false;
    }
    defender.wallSlideDir = 0;
    defender.hitstunTimer = heavy ? 0.34 : 0.2;
    defender.action = 'hitstun';
    defender.actionTimer = 0;
    defender.slamActive = false;

    if (source !== 'ultimate') {
      attacker.energy = Math.min(
        attacker.maxEnergy,
        attacker.energy + (heavy ? 14 : 9) * attacker.energyGainMult
      );
    }
    defender.energy = Math.min(
      defender.maxEnergy,
      defender.energy + (heavy ? 10 : 6) * defender.energyGainMult
    );

    attacker.comboCount += 1;
    attacker.comboDisplayTimer = 1.65;
    if (attacker.id === 'player') {
      this.totalDamageDealt += finalDmg;
      if (attacker.comboCount > this.maxComboAchieved) {
        this.maxComboAchieved = attacker.comboCount;
      }
    }

    // Learnable Skill: Vampiric Aether Drain (heals on 3+ combo or Ultimate!)
    if (
      attacker.unlockedSkills.has('aether_drain') &&
      (attacker.comboCount >= 3 || source === 'ultimate') &&
      attacker.hp < attacker.maxHp
    ) {
      const heal = Math.max(3, Math.round(finalDmg * 0.15));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      this.spawnFloatingText(attacker.x, attacker.y - 98, `+${heal} HP`, '#34d399', 0.92);
    }

    this.hitStopTimer = Math.max(this.hitStopTimer, hitStop);
    this.shakeIntensity = Math.max(this.shakeIntensity, heavy ? 14 : 6);
    soundEngine.playHit(heavy, attacker.powerClass === 'lightning');

    const impactX = (attacker.x + defender.x) * 0.5;
    const impactY = defender.y - 48;
    this.spawnBurst(impactX, impactY, heavy ? 22 : 11, attacker.accentColor, heavy ? 420 : 260);
    if (heavy) {
      this.spawnShockwave(impactX, impactY, 85, attacker.accentColor, 4);
    }
    this.spawnFloatingText(
      defender.x + (Math.random() - 0.5) * 20,
      defender.y - 84,
      heavy ? `-${finalDmg}!` : `-${finalDmg}`,
      heavy ? '#fde047' : '#ffffff',
      heavy ? 1.2 : 0.96
    );

    return true;
  }

  private updateProjectiles(dt: number): void {
    // Projectile vs Projectile clash
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (a.ownerId === b.ownerId || a.life <= 0 || b.life <= 0) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < a.radius + b.radius) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          a.life = 0;
          b.life = 0;
          this.spawnShockwave(mx, my, 110, '#ffffff', 5);
          this.spawnBurst(mx, my, 24, '#38bdf8', 380);
          this.spawnBurst(mx, my, 20, '#f43f5e', 380);
          this.spawnFloatingText(mx, my - 30, 'CLASH!', '#ffffff', 1.15);
          this.shakeIntensity = 12;
          this.hitStopTimer = 0.06;
          soundEngine.playClash();
        }
      }
    }

    for (const p of this.projectiles) {
      if (p.life <= 0) continue;
      p.life -= dt;

      if (p.kind === 'void_singularity') {
        p.vx *= Math.max(0, 1 - 2.6 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const target = p.ownerId === 'player' ? this.bot : this.player;
        const attacker = p.ownerId === 'player' ? this.player : this.bot;
        const dx = p.x - target.x;
        const dy = p.y - (target.y - 46);
        const dist = Math.hypot(dx, dy);

        if (p.pullRadius && dist < p.pullRadius && dist > 10 && target.action !== 'ko') {
          const force = (1 - dist / p.pullRadius) * (p.pullStrength ?? 650);
          target.vx += (dx / dist) * force * dt * 2.4;
          if (!target.grounded) {
            target.vy += (dy / dist) * force * dt * 1.4;
          }
          if (Math.random() < 0.65) {
            const ang = Math.random() * Math.PI * 2;
            const r = p.radius + 30 + Math.random() * 65;
            this.spawnParticle(
              p.x + Math.cos(ang) * r,
              p.y + Math.sin(ang) * r,
              -Math.cos(ang) * 190,
              -Math.sin(ang) * 190,
              2.6,
              0.24,
              '#e879f9',
              0
            );
          }
        }

        p.tickTimer = (p.tickTimer ?? 0.25) - dt;
        if (p.tickTimer <= 0 && dist < p.radius + 46) {
          p.tickTimer = 0.34;
          this.applyDamage(
            attacker,
            target,
            p.damage,
            (dx / (dist || 1)) * 90,
            -40,
            0.025,
            false,
            'projectile'
          );
        }

        if (p.life <= 0) {
          this.spawnShockwave(p.x, p.y, 120, '#e879f9', 4);
          this.spawnBurst(p.x, p.y, 20, '#a78bfa', 320);
          this.damageNearbyObstacles(p.x, p.y, 130, 32);
          soundEngine.playExplosion(false);
        }
        continue;
      }

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.shift();

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Projectiles impact & damage intact cover pillars and floating platforms (strategic cover!)
      const obsDmg = Math.round(p.damage * (p.kind === 'solar_fireball' ? 1.45 : 1.15));
      const hitPillar = this.activePillars.find(
        (pl) =>
          !pl.broken &&
          p.x + p.radius * 0.6 > pl.x &&
          p.x - p.radius * 0.6 < pl.x + pl.w &&
          p.y + p.radius * 0.6 > pl.y &&
          p.y - p.radius * 0.6 < pl.y + pl.h
      );
      if (hitPillar) {
        this.damageObstacle(hitPillar, obsDmg, p.x, p.y, 'pillar');
        if (p.kind === 'solar_fireball') {
          this.spawnShockwave(p.x, p.y, 115, '#fb923c', 4.5);
          this.spawnBurst(p.x, p.y, 20, '#fef08a', 360);
          soundEngine.playExplosion(false);
          this.shakeIntensity = Math.max(this.shakeIntensity, 10);
        } else {
          this.spawnBurst(p.x, p.y, 12, p.accentColor, 260);
          this.spawnShockwave(p.x, p.y, 54, this.arena.accentColor, 3);
        }
        p.life = 0;
        continue;
      }

      const hitPlatform = this.activePlatforms.find(
        (plat) =>
          !plat.broken &&
          p.x + p.radius * 0.6 > plat.x &&
          p.x - p.radius * 0.6 < plat.x + plat.w &&
          p.y + p.radius * 0.65 > plat.y &&
          p.y - p.radius * 0.65 < plat.y + plat.h
      );
      if (hitPlatform) {
        this.damageObstacle(hitPlatform, obsDmg, p.x, p.y, 'platform');
        if (p.kind === 'solar_fireball') {
          this.spawnShockwave(p.x, p.y, 115, '#fb923c', 4.5);
          this.spawnBurst(p.x, p.y, 20, '#fef08a', 360);
          soundEngine.playExplosion(false);
          this.shakeIntensity = Math.max(this.shakeIntensity, 10);
        } else {
          this.spawnBurst(p.x, p.y, 12, p.accentColor, 260);
          this.spawnShockwave(p.x, p.y, 50, this.arena.accentColor, 3);
        }
        p.life = 0;
        continue;
      }

      if (p.kind === 'solar_fireball' && Math.random() < 0.8) {
        this.spawnParticle(
          p.x + (Math.random() - 0.5) * 20,
          p.y + (Math.random() - 0.5) * 20,
          -p.vx * 0.2,
          (Math.random() - 0.5) * 80,
          5 + Math.random() * 4,
          0.25,
          '#fb923c',
          0
        );
      }

      const target = p.ownerId === 'player' ? this.bot : this.player;
      const attacker = p.ownerId === 'player' ? this.player : this.bot;
      const dist = Math.hypot(p.x - target.x, p.y - (target.y - 46));

      if (dist < p.radius + 32) {
        const isFireball = p.kind === 'solar_fireball';
        this.applyDamage(
          attacker,
          target,
          p.damage,
          p.knockbackX,
          p.knockbackY,
          isFireball ? 0.08 : 0.045,
          isFireball,
          'projectile'
        );

        if (isFireball) {
          this.spawnShockwave(p.x, p.y, 145, '#fb923c', 5);
          this.spawnBurst(p.x, p.y, 28, '#fef08a', 440);
          soundEngine.playExplosion(false);
          this.shakeIntensity = Math.max(this.shakeIntensity, 15);
        } else {
          this.spawnLightningArc(p.x, p.y, target.x, target.y - 46, '#facc15', 3);
          this.spawnBurst(p.x, p.y, 14, '#38bdf8', 300);
        }
        p.life = 0;
      }

      if (p.x < ARENA_LEFT - 20 || p.x > ARENA_RIGHT + 20 || p.y < 0 || p.y > GROUND_Y) {
        p.life = 0;
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  private updateClones(dt: number): void {
    for (const c of this.clones) {
      c.life -= dt;
      c.animTime += dt;
      const target = c.ownerId === 'player' ? this.bot : this.player;
      const owner = c.ownerId === 'player' ? this.player : this.bot;

      const dx = target.x - c.x;
      const dy = target.y - c.y;
      c.facing = dx >= 0 ? 1 : -1;
      c.x += Math.sign(dx) * 440 * dt;
      c.y += Math.sign(dy) * Math.min(Math.abs(dy), 260 * dt);

      if (!c.attacked && Math.abs(dx) < 68 && Math.abs(dy) < 80) {
        c.attacked = true;
        c.action = 'melee3';
        const dmg = Math.round(11 * owner.blastMult);
        this.applyDamage(owner, target, dmg, c.facing * 260, -160, 0.04, false, 'projectile');
        this.spawnBurst(c.x, c.y - 46, 16, '#e879f9', 260);
        this.spawnFloatingText(target.x, target.y - 96, 'CLONE STRIKE!', '#c084fc', 0.92);
        c.life = Math.min(c.life, 0.16);
      }
    }
    this.clones = this.clones.filter((c) => c.life > 0);
  }

  private updateBeams(dt: number): void {
    for (const b of this.beams) {
      b.life -= dt;
      b.tickTimer -= dt;

      const target = b.ownerId === 'player' ? this.bot : this.player;
      const owner = b.ownerId === 'player' ? this.player : this.bot;

      b.x = owner.x + owner.facing * 36;
      b.y = owner.y - 52;
      b.facing = owner.facing;

      if (Math.random() < 0.85) {
        const sx = b.x + b.facing * (Math.random() * 900);
        const sy = b.y + (Math.random() - 0.5) * b.width;
        this.spawnParticle(
          sx,
          sy,
          b.facing * 260,
          (Math.random() - 0.5) * 220,
          3.5,
          0.22,
          b.accentColor,
          0
        );
      }

      if (b.tickTimer <= 0) {
        b.tickTimer = 0.11;
        const inFront = b.facing === 1 ? target.x >= b.x - 20 : target.x <= b.x + 20;
        const inY = Math.abs(target.y - 46 - b.y) < b.width * 0.72 + 34;

        if (inFront && inY) {
          this.applyDamage(
            owner,
            target,
            b.damagePerTick,
            b.facing * 240,
            -90,
            0.025,
            b.life < 0.16,
            'ultimate'
          );
          this.shakeIntensity = Math.max(this.shakeIntensity, 14);
        }

        // Ultimate beams carve through breakable pillars & platforms in their path
        const beamTop = b.y - b.width * 0.55;
        const beamBot = b.y + b.width * 0.55;
        const beamObsDmg = Math.max(16, Math.round(b.damagePerTick * 1.6));
        for (const pl of this.activePillars) {
          if (pl.broken) continue;
          const obsInFront = b.facing === 1 ? pl.x + pl.w >= b.x : pl.x <= b.x;
          const overlapsY = pl.y <= beamBot && pl.y + pl.h >= beamTop;
          if (obsInFront && overlapsY) {
            this.damageObstacle(pl, beamObsDmg, pl.x + pl.w * 0.5, b.y, 'pillar');
          }
        }
        for (const plat of this.activePlatforms) {
          if (plat.broken) continue;
          const obsInFront = b.facing === 1 ? plat.x + plat.w >= b.x : plat.x <= b.x;
          const overlapsY = plat.y <= beamBot && plat.y + plat.h >= beamTop;
          if (obsInFront && overlapsY) {
            this.damageObstacle(plat, beamObsDmg, plat.x + plat.w * 0.5, plat.y + plat.h * 0.5, 'platform');
          }
        }
      }
    }

    this.beams = this.beams.filter((b) => b.life > 0);
  }

  private updateEffects(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.vx *= Math.max(0, 1 - p.drag * dt);
      p.vy *= Math.max(0, 1 - p.drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const sw of this.shockwaves) {
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * (1 - Math.pow(1 - t, 3));
    }
    this.shockwaves = this.shockwaves.filter((s) => s.life > 0);

    for (const a of this.arcs) a.life -= dt;
    this.arcs = this.arcs.filter((a) => a.life > 0);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.max(0, 1 - 4.5 * dt);
    }
    this.floatingTexts = this.floatingTexts.filter((t) => t.life > 0);
  }

  private updateAfterimagesAndScarf(f: Fighter, dt: number, spawnTrail: boolean): void {
    const progress = f.actionDuration > 0 ? 1 - f.actionTimer / f.actionDuration : 0;
    const pose = buildSkeletonPose(
      f.x,
      f.y,
      f.facing,
      f.action,
      progress,
      f.animTime,
      f.vy,
      f.scarfNodes
    );
    updateScarfPhysics(f.scarfNodes, pose.neck, f.facing, f.vx, f.vy, dt, this.arenaTime);

    f.afterimageTimer -= dt;
    if (spawnTrail && f.afterimageTimer <= 0) {
      f.afterimageTimer = 0.032;
      f.afterimages.push({
        pose,
        alpha: 0.72,
        color: f.wallAmbushTimer > 0 ? '#fde047' : f.coreColor,
        accentColor: f.accentColor,
        lineWidth: 5,
      });
      if (f.afterimages.length > 9) f.afterimages.shift();
    }
    this.decayAfterimages(f, dt);
  }

  private pushAfterimage(f: Fighter): void {
    const progress = f.actionDuration > 0 ? 1 - f.actionTimer / f.actionDuration : 0;
    const pose = buildSkeletonPose(
      f.x,
      f.y,
      f.facing,
      f.action,
      progress,
      f.animTime,
      f.vy,
      f.scarfNodes
    );
    f.afterimages.push({
      pose,
      alpha: 0.85,
      color: f.coreColor,
      accentColor: f.accentColor,
      lineWidth: 5,
    });
    if (f.afterimages.length > 10) f.afterimages.shift();
  }

  private decayAfterimages(f: Fighter, dt: number): void {
    for (const g of f.afterimages) {
      g.alpha -= dt * 3.4;
    }
    f.afterimages = f.afterimages.filter((g) => g.alpha > 0.02);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: string,
    gravity = 520,
    shape: Particle['shape'] = 'circle'
  ): void {
    if (this.particles.length > 260) return;
    this.particles.push({
      x,
      y,
      vx,
      vy,
      size,
      life,
      maxLife: life,
      color,
      gravity,
      drag: 2.2,
      shape,
    });
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.85);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 40,
        2.4 + Math.random() * 4.2,
        0.24 + Math.random() * 0.34,
        i % 3 === 0 ? '#ffffff' : color,
        360,
        i % 2 === 0 ? 'spark' : 'circle'
      );
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth = 4
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      life: 0.34,
      maxLife: 0.34,
      color,
      lineWidth,
    });
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width = 3
  ): void {
    const segments = 9;
    const points: Vec2[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 34;
      const perpX = -(y2 - y1);
      const perpY = x2 - x1;
      const len = Math.hypot(perpX, perpY) || 1;
      points.push({
        x: x1 + (x2 - x1) * t + (perpX / len) * jitter,
        y: y1 + (y2 - y1) * t + (perpY / len) * jitter,
      });
    }
    this.arcs.push({
      points,
      color,
      life: 0.18,
      maxLife: 0.18,
      width,
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -115,
      text,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private emitHudThrottled(rawDt: number): void {
    this.hudEmitTimer -= rawDt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.032;
      this.emitHud();
    }
  }

  public emitHud(): void {
    if (!this.player || !this.bot) return;
    this.callbacks.onHudUpdate({
      playerHp: Math.ceil(this.player.hp),
      playerMaxHp: this.player.maxHp,
      playerDisplayHp: this.player.displayHp,
      playerEnergy: Math.floor(this.player.energy),
      playerMaxEnergy: this.player.maxEnergy,
      playerCombo: this.player.comboCount,
      playerClass: this.player.powerClass,
      playerDashReady: 1 - this.player.dashCooldown / this.player.dashMaxCooldown,
      playerBlastReady: 1 - this.player.blastCooldown / this.player.blastMaxCooldown,
      playerNovaUnlocked: this.player.unlockedSkills.has('shockwave_nova'),
      playerNovaReady: 1 - this.player.novaCooldown / this.player.novaMaxCooldown,
      playerBlocking: this.player.action === 'block',
      playerCounterReady:
        this.player.powerClass === 'shadow' && this.player.counterReadyCooldown <= 0,
      playerWallHanging: this.player.wallSlideDir !== 0,
      playerSecondWindReady:
        this.player.unlockedSkills.has('second_wind') && !this.player.secondWindUsed,

      botHp: Math.ceil(this.bot.hp),
      botMaxHp: this.bot.maxHp,
      botDisplayHp: this.bot.displayHp,
      botEnergy: Math.floor(this.bot.energy),
      botMaxEnergy: this.bot.maxEnergy,
      botCombo: this.bot.comboCount,
      botClass: this.bot.powerClass,
      botName: this.botName,

      arenaName: this.arena.name,
      roundNumber: this.roundNumber,
      playerRoundsWon: this.playerRoundsWon,
      botRoundsWon: this.botRoundsWon,
      roundTimer: Math.ceil(this.roundTimer),
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      mode: this.mode,
      towerFloor: this.towerFloor,
      difficulty: this.difficulty,
    });
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeIntensity > 0.4) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      ctx.translate(sx, sy);
    }

    this.drawArenaBackground(ctx);
    this.drawArenaObstacles(ctx);

    for (const c of this.clones) {
      const pose = buildSkeletonPose(
        c.x,
        c.y,
        c.facing,
        c.action,
        0.55,
        c.animTime,
        0,
        createInitialScarf(c.x, c.y)
      );
      drawSkeleton(
        ctx,
        pose,
        c.color,
        c.color,
        c.accentColor,
        Math.min(0.75, c.life / c.maxLife),
        5,
        true
      );
    }

    if (this.player && this.bot) {
      drawFighterComplete(ctx, this.bot);
      drawFighterComplete(ctx, this.player);
    }

    this.drawProjectiles(ctx);
    this.drawBeams(ctx);

    for (const arc of this.arcs) {
      if (arc.points.length < 2) continue;
      ctx.save();
      ctx.globalAlpha = arc.life / arc.maxLife;
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = arc.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(arc.points[0].x, arc.points[0].y);
      for (let i = 1; i < arc.points.length; i++) {
        ctx.lineTo(arc.points[i].x, arc.points[i].y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, arc.width * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    for (const sw of this.shockwaves) {
      ctx.save();
      const alpha = sw.life / sw.maxLife;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = sw.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.shape === 'shard' ? 6 : 10;
      if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.55);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.x * 0.045 + p.y * 0.03);
        const s = p.size * (0.45 + alpha * 0.65);
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.35);
        ctx.lineTo(s * 0.35, -s * 0.85);
        ctx.lineTo(s, s * 0.25);
        ctx.lineTo(-s * 0.2, s * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.save();
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(24 * ft.scale)}px 'Barlow Condensed', 'Impact', sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(6, 9, 19, 0.88)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (this.screenFlashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlashAlpha;
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(-40, -40, ARENA_WIDTH + 80, ARENA_HEIGHT + 80);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawArenaBackground(ctx: CanvasRenderingContext2D): void {
    const sky = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    sky.addColorStop(0, '#050812');
    sky.addColorStop(0.58, '#0b1222');
    sky.addColorStop(1, '#111a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -40, ARENA_WIDTH + 80, ARENA_HEIGHT + 80);

    const horizon = ctx.createRadialGradient(
      ARENA_WIDTH * 0.5,
      GROUND_Y - 60,
      30,
      ARENA_WIDTH * 0.5,
      GROUND_Y - 60,
      580
    );
    horizon.addColorStop(0, `${this.arena.accentColor}1c`);
    horizon.addColorStop(0.55, 'rgba(15, 23, 42, 0.03)');
    horizon.addColorStop(1, 'transparent');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

    // Distant silhouettes
    const bgPillars = [
      { x: 185, w: 42, h: 260, o: 0.22 },
      { x: 420, w: 28, h: 195, o: 0.16 },
      { x: 640, w: 68, h: 320, o: 0.18 },
      { x: 860, w: 28, h: 195, o: 0.16 },
      { x: 1095, w: 42, h: 265, o: 0.22 },
    ];
    for (const pl of bgPillars) {
      ctx.fillStyle = `rgba(15, 23, 42, ${pl.o + 0.32})`;
      ctx.fillRect(pl.x - pl.w / 2, GROUND_Y - pl.h, pl.w, pl.h);
      ctx.fillStyle = `rgba(148, 163, 184, ${pl.o * 0.4})`;
      ctx.fillRect(pl.x - 1, GROUND_Y - pl.h + 20, 2, pl.h - 40);
    }

    // Floating sacred ring
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH * 0.5, GROUND_Y - 210, 145, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `${this.arena.accentColor}26`;
    ctx.beginPath();
    ctx.arc(
      ARENA_WIDTH * 0.5,
      GROUND_Y - 210,
      122,
      this.arenaTime * 0.28,
      this.arenaTime * 0.28 + Math.PI * 1.25
    );
    ctx.stroke();
    ctx.restore();

    for (const m of this.ambientMotes) {
      ctx.save();
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = m.hue;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fighting stage floor
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
    floorGrad.addColorStop(0, '#141e33');
    floorGrad.addColorStop(0.25, '#0b1220');
    floorGrad.addColorStop(1, '#050811');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.11 + this.floorPulse * 0.22})`;
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      const topX = ARENA_WIDTH * 0.5 + i * 74;
      const botX = ARENA_WIDTH * 0.5 + i * 140;
      ctx.beginPath();
      ctx.moveTo(topX, GROUND_Y);
      ctx.lineTo(botX, ARENA_HEIGHT);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 38);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y + 38);
    ctx.moveTo(0, GROUND_Y + 86);
    ctx.lineTo(ARENA_WIDTH, GROUND_Y + 86);
    ctx.stroke();

    const rimGrad = ctx.createLinearGradient(0, 0, ARENA_WIDTH, 0);
    rimGrad.addColorStop(0, 'rgba(34, 211, 238, 0.25)');
    rimGrad.addColorStop(0.25, 'rgba(34, 211, 238, 0.85)');
    rimGrad.addColorStop(0.5, 'rgba(226, 232, 240, 0.9)');
    rimGrad.addColorStop(0.75, 'rgba(244, 63, 94, 0.85)');
    rimGrad.addColorStop(1, 'rgba(244, 63, 94, 0.25)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 3;
    ctx.shadowColor = this.floorPulse > 0.2 ? '#fb923c' : this.arena.accentColor;
    ctx.shadowBlur = 12 + this.floorPulse * 14;
    ctx.beginPath();
    ctx.moveTo(ARENA_LEFT - 18, GROUND_Y);
    ctx.lineTo(ARENA_RIGHT + 18, GROUND_Y);
    ctx.stroke();
    ctx.restore();
  }

  private drawArenaObstacles(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // 1. Climbable Left & Right Arena Boundary Walls (visual cue for Wall-Hang!)
    const wallW = 22;
    const drawSideWall = (x: number, innerEdgeX: number, color: string) => {
      const g = ctx.createLinearGradient(x, 0, x + wallW, 0);
      g.addColorStop(0, '#0b1222');
      g.addColorStop(1, '#18243d');
      ctx.fillStyle = g;
      ctx.fillRect(x, 120, wallW, GROUND_Y - 120);

      // Glowing grip edge line
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(innerEdgeX, 130);
      ctx.lineTo(innerEdgeX, GROUND_Y);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Etched wall-grip notches
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      for (let y = 175; y < GROUND_Y - 30; y += 44) {
        ctx.beginPath();
        ctx.moveTo(x + 5, y);
        ctx.lineTo(x + wallW - 5, y);
        ctx.stroke();
      }
    };
    drawSideWall(ARENA_LEFT - wallW - 14, ARENA_LEFT - 14, 'rgba(34, 211, 238, 0.72)');
    drawSideWall(ARENA_RIGHT + 14, ARENA_RIGHT + 14, 'rgba(244, 63, 94, 0.72)');

    // 2. Breakable Floating Elevated Platforms (Provide vertical cover & shatter under fire)
    for (const plat of this.activePlatforms) {
      if (plat.broken) {
        const prog = Math.max(0, Math.min(1, 1 - plat.respawnTimer / OBSTACLE_RESPAWN_TIME));
        const pulse = 0.2 + Math.sin(this.arenaTime * 7 + plat.id) * 0.08;
        ctx.save();
        ctx.globalAlpha = pulse + prog * 0.35;
        ctx.strokeStyle = this.arena.accentColor;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        ctx.setLineDash([]);
        // Reform progress beam expanding from center
        const reformW = plat.w * prog;
        ctx.fillStyle = `${this.arena.accentColor}45`;
        ctx.fillRect(plat.x + (plat.w - reformW) * 0.5, plat.y + plat.h * 0.5 - 2, reformW, 4);
        ctx.restore();
        continue;
      }

      const hpRatio = plat.hp / plat.maxHp;
      const sx = plat.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
      const sy = plat.shakeTimer > 0 ? (Math.random() - 0.5) * 4 : 0;
      const px = plat.x + sx;
      const py = plat.y + sy;

      // Subtle under-glow beam
      const under = ctx.createLinearGradient(px, py, px, py + 30);
      under.addColorStop(0, hpRatio < 0.42 ? 'rgba(249, 115, 22, 0.26)' : `${this.arena.accentColor}30`);
      under.addColorStop(1, 'transparent');
      ctx.fillStyle = under;
      ctx.fillRect(px + 8, py + plat.h, plat.w - 16, 26);

      // Platform slab
      ctx.fillStyle = plat.hitFlashTimer > 0 ? '#475569' : '#152038';
      ctx.strokeStyle =
        plat.hitFlashTimer > 0
          ? '#f8fafc'
          : hpRatio < 0.42
            ? 'rgba(251, 146, 60, 0.78)'
            : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, py, plat.w, plat.h, 4);
      ctx.fill();
      ctx.stroke();

      // Top illuminated energy lip
      const lipColor =
        plat.hitFlashTimer > 0
          ? '#ffffff'
          : hpRatio < 0.42
            ? '#fb923c'
            : this.arena.accentColor;
      ctx.strokeStyle = lipColor;
      ctx.shadowColor = lipColor;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 1);
      ctx.lineTo(px + plat.w - 4, py + 1);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Progressive fracture cracks when damaged
      if (plat.breakable && hpRatio < 0.78) {
        ctx.save();
        ctx.strokeStyle = hpRatio < 0.42 ? '#fb923c' : '#fde047';
        ctx.shadowColor = hpRatio < 0.42 ? '#f97316' : '#facc15';
        ctx.shadowBlur = 6;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Primary crack across center-left
        ctx.moveTo(px + plat.w * 0.32, py + 1);
        ctx.lineTo(px + plat.w * 0.38, py + plat.h * 0.55);
        ctx.lineTo(px + plat.w * 0.34, py + plat.h - 1);
        // Primary crack right side
        ctx.moveTo(px + plat.w * 0.72, py + plat.h - 1);
        ctx.lineTo(px + plat.w * 0.67, py + plat.h * 0.45);
        ctx.lineTo(px + plat.w * 0.74, py + 1);
        if (hpRatio < 0.42) {
          // Critical shatter web
          ctx.moveTo(px + plat.w * 0.5, py + 1);
          ctx.lineTo(px + plat.w * 0.54, py + plat.h * 0.52);
          ctx.lineTo(px + plat.w * 0.47, py + plat.h - 1);
          ctx.moveTo(px + plat.w * 0.16, py + plat.h * 0.25);
          ctx.lineTo(px + plat.w * 0.26, py + plat.h * 0.8);
          ctx.moveTo(px + plat.w * 0.84, py + plat.h * 0.2);
          ctx.lineTo(px + plat.w * 0.78, py + plat.h * 0.85);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Clean thin integrity bar inset along bottom edge when damaged
      if (plat.breakable && plat.hp < plat.maxHp) {
        const barW = plat.w - 16;
        const barX = px + 8;
        const barY = py + plat.h - 4;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(barX, barY, barW, 2.5);
        ctx.fillStyle = hpRatio < 0.35 ? '#f43f5e' : hpRatio < 0.68 ? '#fbbf24' : this.arena.accentColor;
        ctx.fillRect(barX, barY, barW * hpRatio, 2.5);
      }
    }

    // 3. Solid Breakable Climbable Cover Pillars (Block projectiles, support Wall-Hang, shatter under pressure!)
    for (const pl of this.activePillars) {
      if (pl.broken) {
        const prog = Math.max(0, Math.min(1, 1 - pl.respawnTimer / OBSTACLE_RESPAWN_TIME));
        const pulse = 0.18 + Math.sin(this.arenaTime * 7 + pl.id) * 0.08;
        ctx.save();
        ctx.globalAlpha = pulse + prog * 0.35;
        ctx.strokeStyle = this.arena.accentColor;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 7]);
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
        ctx.setLineDash([]);
        // Rising materialized hologram silhouette from floor upward
        const reformH = pl.h * prog;
        ctx.fillStyle = `${this.arena.accentColor}26`;
        ctx.fillRect(pl.x + 2, pl.y + pl.h - reformH, pl.w - 4, reformH);
        ctx.restore();
        continue;
      }

      const hpRatio = pl.hp / pl.maxHp;
      const sx = pl.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
      const sy = pl.shakeTimer > 0 ? (Math.random() - 0.5) * 3 : 0;
      const px = pl.x + sx;
      const py = pl.y + sy;

      const grad = ctx.createLinearGradient(px, py, px + pl.w, py + pl.h);
      if (pl.hitFlashTimer > 0) {
        grad.addColorStop(0, '#64748b');
        grad.addColorStop(1, '#334155');
      } else {
        grad.addColorStop(0, '#1e2c48');
        grad.addColorStop(1, '#0d1527');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pl.w, pl.h);

      // Border + climbable glowing vertical grip strips
      ctx.strokeStyle =
        pl.hitFlashTimer > 0
          ? '#f8fafc'
          : hpRatio < 0.42
            ? 'rgba(251, 146, 60, 0.78)'
            : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pl.w, pl.h);

      const trimColor =
        pl.hitFlashTimer > 0
          ? '#ffffff'
          : hpRatio < 0.42
            ? '#fb923c'
            : this.arena.accentColor;
      ctx.strokeStyle = trimColor;
      ctx.shadowColor = trimColor;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py + 2);
      ctx.lineTo(px + pl.w, py + 2);
      ctx.moveTo(px + 1, py + 14);
      ctx.lineTo(px + 1, py + pl.h - 14);
      ctx.moveTo(px + pl.w - 1, py + 14);
      ctx.lineTo(px + pl.w - 1, py + pl.h - 14);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Center rune line
      ctx.strokeStyle = `${trimColor}44`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + pl.w * 0.5, py + 18);
      ctx.lineTo(px + pl.w * 0.5, py + pl.h - 18);
      ctx.stroke();

      // Progressive glowing fracture cracks across pillar face
      if (pl.breakable && hpRatio < 0.78) {
        ctx.save();
        ctx.strokeStyle = hpRatio < 0.42 ? '#fb923c' : '#fde047';
        ctx.shadowColor = hpRatio < 0.42 ? '#f97316' : '#facc15';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        // Upper fracture
        ctx.moveTo(px + 2, py + pl.h * 0.28);
        ctx.lineTo(px + pl.w * 0.45, py + pl.h * 0.34);
        ctx.lineTo(px + pl.w * 0.68, py + pl.h * 0.24);
        // Lower fracture
        ctx.moveTo(px + pl.w - 2, py + pl.h * 0.64);
        ctx.lineTo(px + pl.w * 0.52, py + pl.h * 0.58);
        ctx.lineTo(px + pl.w * 0.26, py + pl.h * 0.72);
        if (hpRatio < 0.42) {
          // Deep critical splitting cracks
          ctx.moveTo(px + pl.w * 0.45, py + pl.h * 0.34);
          ctx.lineTo(px + pl.w * 0.52, py + pl.h * 0.58);
          ctx.moveTo(px + 2, py + pl.h * 0.52);
          ctx.lineTo(px + pl.w * 0.38, py + pl.h * 0.48);
          ctx.lineTo(px + pl.w - 2, py + pl.h * 0.42);
          ctx.moveTo(px + pl.w * 0.5, py + 4);
          ctx.lineTo(px + pl.w * 0.35, py + pl.h * 0.18);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Clean thin integrity bar inset near top cap when damaged
      if (pl.breakable && pl.hp < pl.maxHp) {
        const barW = pl.w - 10;
        const barX = px + 5;
        const barY = py + 7;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(barX, barY, barW, 3);
        ctx.fillStyle = hpRatio < 0.35 ? '#f43f5e' : hpRatio < 0.68 ? '#fbbf24' : this.arena.accentColor;
        ctx.fillRect(barX, barY, barW * hpRatio, 3);
      }
    }

    // 4. Energy Jump-Pads (Air-Launch Vents)
    for (const pad of this.arena.jumpPads) {
      const pulse = 0.55 + Math.sin(this.arenaTime * 8) * 0.35;
      // Rising air stream chevrons
      const stream = ctx.createLinearGradient(pad.x, pad.y, pad.x, pad.y - 68);
      stream.addColorStop(0, `${this.arena.accentColor}55`);
      stream.addColorStop(1, 'transparent');
      ctx.fillStyle = stream;
      ctx.fillRect(pad.x + 6, pad.y - 68, pad.w - 12, 68);

      // Pad base
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = this.arena.accentColor;
      ctx.shadowColor = this.arena.accentColor;
      ctx.shadowBlur = 14 * pulse;
      ctx.lineWidth = 2.5;
      ctx.fillRect(pad.x, pad.y, pad.w, 8);
      ctx.strokeRect(pad.x, pad.y, pad.w, 8);

      // Animated rising chevron
      const rise = (this.arenaTime * 48) % 36;
      ctx.globalAlpha = Math.max(0, 1 - rise / 36);
      ctx.beginPath();
      const cx = pad.x + pad.w * 0.5;
      const cy = pad.y - 8 - rise;
      ctx.moveTo(cx - 14, cy + 7);
      ctx.lineTo(cx, cy - 3);
      ctx.lineTo(cx + 14, cy + 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      ctx.save();
      if (p.kind === 'void_singularity') {
        const pulse = 1 + Math.sin(this.arenaTime * 18) * 0.08;
        const r = p.radius * pulse;

        if (p.pullRadius) {
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.pullRadius * 0.55, this.arenaTime * 3, this.arenaTime * 3 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const grad = ctx.createRadialGradient(p.x, p.y, r * 0.35, p.x, p.y, r * 2.1);
        grad.addColorStop(0, '#000000');
        grad.addColorStop(0.45, '#581c87cc');
        grad.addColorStop(0.75, '#e879f966');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#03010a';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'solar_fireball') {
        if (p.trail.length > 1) {
          for (let i = 0; i < p.trail.length; i++) {
            const t = i / p.trail.length;
            ctx.fillStyle = `rgba(249, 115, 22, ${t * 0.4})`;
            ctx.beginPath();
            ctx.arc(p.trail[i].x, p.trail[i].y, p.radius * (0.4 + t * 0.55), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius * 1.45);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.32, '#fef08a');
        grad.addColorStop(0.68, '#f97316');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.shadowColor = p.accentColor;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let i = 1; i < p.trail.length; i++) {
            ctx.lineTo(p.trail[i].x, p.trail[i].y + (Math.random() - 0.5) * 10);
          }
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = p.accentColor;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawBeams(ctx: CanvasRenderingContext2D): void {
    for (const b of this.beams) {
      ctx.save();
      const lifeRatio = Math.min(1, (b.life / b.maxLife) * 2.2);
      const beamH = b.width * (0.65 + lifeRatio * 0.45) + Math.sin(this.arenaTime * 60) * 6;
      const startX = b.x;
      const endX = b.facing === 1 ? ARENA_WIDTH + 40 : -40;
      const leftX = Math.min(startX, endX);
      const drawW = Math.abs(endX - startX);

      ctx.globalAlpha = lifeRatio * 0.85;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 32;
      ctx.fillStyle = b.color;
      ctx.fillRect(leftX, b.y - beamH * 0.62, drawW, beamH * 1.24);

      ctx.fillStyle = b.accentColor;
      ctx.fillRect(leftX, b.y - beamH * 0.36, drawW, beamH * 0.72);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(leftX, b.y - beamH * 0.16, drawW, beamH * 0.32);

      const flare = ctx.createRadialGradient(startX, b.y, 6, startX, b.y, beamH * 1.1);
      flare.addColorStop(0, '#ffffff');
      flare.addColorStop(0.45, b.accentColor);
      flare.addColorStop(1, 'transparent');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(startX, b.y, beamH * 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}
