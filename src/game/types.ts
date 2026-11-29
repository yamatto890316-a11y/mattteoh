export type PowerClass = 'lightning' | 'solar' | 'shadow';

export type Difficulty = 'rookie' | 'challenger' | 'boss';

export type GameMode = 'duel' | 'tower';

export type ArenaId = 'sanctum' | 'monolith' | 'chasm' | 'citadel';

export type SkillId =
  | 'shockwave_nova'
  | 'triple_jump'
  | 'aether_drain'
  | 'twin_cast'
  | 'wall_ambush'
  | 'second_wind';

export type ScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_OVER'
  | 'MATCH_OVER'
  | 'TOWER_CLEAR';

export type FighterAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wall_hang'
  | 'block'
  | 'melee1'
  | 'melee2'
  | 'melee3'
  | 'melee4'
  | 'meteor_slam'
  | 'blast'
  | 'dash'
  | 'nova_burst'
  | 'ultimate'
  | 'hitstun'
  | 'counter_strike'
  | 'ko'
  | 'victory';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  breakable?: boolean;
  maxHp?: number;
}

export interface ObstaclePillar {
  x: number;
  y: number;
  w: number;
  h: number;
  breakable?: boolean;
  maxHp?: number;
}

export interface RuntimePlatform extends Platform {
  id: number;
  hp: number;
  maxHp: number;
  breakable: boolean;
  broken: boolean;
  respawnTimer: number;
  hitFlashTimer: number;
  shakeTimer: number;
}

export interface RuntimePillar extends ObstaclePillar {
  id: number;
  hp: number;
  maxHp: number;
  breakable: boolean;
  broken: boolean;
  respawnTimer: number;
  hitFlashTimer: number;
  shakeTimer: number;
}

export interface JumpPad {
  x: number;
  y: number;
  w: number;
  boostVy: number;
}

export interface ArenaLayout {
  id: ArenaId;
  name: string;
  subtitle: string;
  accentColor: string;
  platforms: Platform[];
  pillars: ObstaclePillar[];
  jumpPads: JumpPad[];
}

export interface SkeletonPose {
  x: number;
  y: number;
  facing: 1 | -1;
  head: Vec2;
  neck: Vec2;
  pelvis: Vec2;
  lShoulder: Vec2;
  lElbow: Vec2;
  lHand: Vec2;
  rShoulder: Vec2;
  rElbow: Vec2;
  rHand: Vec2;
  lKnee: Vec2;
  lFoot: Vec2;
  rKnee: Vec2;
  rFoot: Vec2;
  scarf: Vec2[];
}

export interface Afterimage {
  pose: SkeletonPose;
  alpha: number;
  color: string;
  accentColor: string;
  lineWidth: number;
}

export interface Fighter {
  id: 'player' | 'bot';
  name: string;
  powerClass: PowerClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  displayHp: number;
  energy: number;
  maxEnergy: number;
  grounded: boolean;
  onPlatform: boolean;
  platformDropTimer: number;
  wallSlideDir: -1 | 0 | 1; // -1 hanging on left wall/pillar face, 1 hanging on right wall/pillar face
  wallStickTimer: number;
  wallAmbushTimer: number;
  jumpsLeft: number;
  maxJumps: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  actionHitApplied: boolean;
  comboStep: number;
  comboResetTimer: number;
  comboCount: number;
  comboDisplayTimer: number;
  hitstunTimer: number;
  invulnTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  blastCooldown: number;
  blastMaxCooldown: number;
  novaCooldown: number;
  novaMaxCooldown: number;
  blockHoldTime: number;
  counterWindowTimer: number;
  counterReadyCooldown: number;
  animTime: number;
  coreColor: string;
  glowColor: string;
  accentColor: string;
  afterimages: Afterimage[];
  afterimageTimer: number;
  scarfNodes: Vec2[];
  speedMult: number;
  jumpMult: number;
  damageMult: number;
  blastMult: number;
  energyGainMult: number;
  shieldReduction: number;
  slamActive: boolean;
  ultimatePhase: number;
  ultimateTargetX: number;
  unlockedSkills: Set<SkillId>;
  secondWindUsed: boolean;
}

export interface Projectile {
  id: number;
  ownerId: 'player' | 'bot';
  powerClass: PowerClass;
  kind: 'lightning_bolt' | 'solar_fireball' | 'void_singularity' | 'lightning_strike';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  life: number;
  maxLife: number;
  color: string;
  accentColor: string;
  hitIds: Set<string>;
  pullRadius?: number;
  pullStrength?: number;
  tickTimer?: number;
  trail: Vec2[];
}

export interface ShadowClone {
  id: number;
  ownerId: 'player' | 'bot';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  attacked: boolean;
  color: string;
  accentColor: string;
  animTime: number;
  action: 'dash' | 'melee2' | 'melee3';
}

export interface BeamEffect {
  id: number;
  ownerId: 'player' | 'bot';
  powerClass: PowerClass;
  x: number;
  y: number;
  facing: 1 | -1;
  width: number;
  length: number;
  life: number;
  maxLife: number;
  damagePerTick: number;
  tickTimer: number;
  color: string;
  accentColor: string;
  kind: 'plasma_beam' | 'thunder_rail' | 'void_collapse';
  angle?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  drag: number;
  shape: 'circle' | 'spark' | 'ring' | 'shard';
}

export interface LightningArc {
  points: Vec2[];
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  melee: boolean;
  blast: boolean;
  dash: boolean;
  skill: boolean; // Key O: Learned Active Skill (Shockwave Nova)
  ultimate: boolean; // Key I: Ultimate
}

export interface StatAllocation {
  str: number; // Strength: Melee & Wall-Kick Damage
  agi: number; // Agility: Move Speed, Jump Height, Dash Recovery
  vit: number; // Vitality: Max HP & Shield Reduction
  foc: number; // Focus: Blast/Ult Damage & Energy Gain
}

export interface UpgradeLevels {
  vitality: number;
  kinetic: number;
  plasma: number;
  flux: number;
  aegis: number;
}

export interface TowerProgress {
  coins: number;
  statPoints: number;
  skillPoints: number;
  highestFloor: number;
  currentFloor: number;
  stats: StatAllocation;
  unlockedSkills: SkillId[];
  upgrades: UpgradeLevels;
  totalWins: number;
}

export interface HudSnapshot {
  playerHp: number;
  playerMaxHp: number;
  playerDisplayHp: number;
  playerEnergy: number;
  playerMaxEnergy: number;
  playerCombo: number;
  playerClass: PowerClass;
  playerDashReady: number;
  playerBlastReady: number;
  playerNovaUnlocked: boolean;
  playerNovaReady: number;
  playerBlocking: boolean;
  playerCounterReady: boolean;
  playerWallHanging: boolean;
  playerSecondWindReady: boolean;

  botHp: number;
  botMaxHp: number;
  botDisplayHp: number;
  botEnergy: number;
  botMaxEnergy: number;
  botCombo: number;
  botClass: PowerClass;
  botName: string;

  arenaName: string;
  roundNumber: number;
  playerRoundsWon: number;
  botRoundsWon: number;
  roundTimer: number;
  bannerText: string;
  bannerSubtext: string;
  mode: GameMode;
  towerFloor: number;
  difficulty: Difficulty;
}

export interface MatchResult {
  winner: 'player' | 'bot';
  mode: GameMode;
  playerRoundsWon: number;
  botRoundsWon: number;
  towerFloor: number;
  coinsEarned: number;
  statPointsEarned: number;
  skillPointsEarned: number;
  maxCombo: number;
  damageDealt: number;
  ultimatesUsed: number;
  perfectRound: boolean;
}
