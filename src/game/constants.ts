import {
  ArenaId,
  ArenaLayout,
  Difficulty,
  PowerClass,
  SkillId,
  StatAllocation,
  UpgradeLevels,
} from './types';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const GROUND_Y = 585;
export const ARENA_LEFT = 56;
export const ARENA_RIGHT = ARENA_WIDTH - 56;

export const GRAVITY = 2150;
export const MOVE_ACCEL = 3600;
export const AIR_ACCEL = 2300;
export const GROUND_FRICTION = 14;
export const AIR_FRICTION = 2.4;
export const JUMP_VELOCITY = -785;
export const DOUBLE_JUMP_VELOCITY = -715;
export const WALL_SLIDE_MAX_VY = 140;
export const WALL_JUMP_VX = 540;
export const WALL_JUMP_VY = -770;

export const ARENA_LIST: ArenaId[] = ['sanctum', 'monolith', 'chasm', 'citadel'];

export const ARENA_LAYOUTS: Record<ArenaId, ArenaLayout> = {
  sanctum: {
    id: 'sanctum',
    name: 'Aether Sanctum',
    subtitle: 'Breakable Floating Platforms & Crystal Cover Pillars',
    accentColor: '#22d3ee',
    platforms: [
      { x: 205, y: 435, w: 225, h: 16, breakable: true, maxHp: 85 },
      { x: 850, y: 435, w: 225, h: 16, breakable: true, maxHp: 85 },
      { x: 515, y: 315, w: 250, h: 16, breakable: true, maxHp: 100 },
    ],
    pillars: [
      { x: 470, y: 475, w: 46, h: 110, breakable: true, maxHp: 90 },
      { x: 764, y: 475, w: 46, h: 110, breakable: true, maxHp: 90 },
    ],
    jumpPads: [],
  },
  monolith: {
    id: 'monolith',
    name: 'Sky Monolith',
    subtitle: 'Breakable Center Cover Monolith & Floating Perches',
    accentColor: '#38bdf8',
    platforms: [
      { x: 165, y: 420, w: 220, h: 16, breakable: true, maxHp: 90 },
      { x: 895, y: 420, w: 220, h: 16, breakable: true, maxHp: 90 },
      { x: 520, y: 250, w: 240, h: 16, breakable: true, maxHp: 80 },
    ],
    pillars: [
      { x: 604, y: 375, w: 72, h: 210, breakable: true, maxHp: 145 },
    ],
    jumpPads: [],
  },
  chasm: {
    id: 'chasm',
    name: 'Flux Vents',
    subtitle: 'Air-Launch Pads, Breakable Center Shrine & Cover Blocks',
    accentColor: '#a78bfa',
    platforms: [
      { x: 465, y: 365, w: 350, h: 16, breakable: true, maxHp: 115 },
      { x: 150, y: 465, w: 185, h: 16, breakable: true, maxHp: 80 },
      { x: 945, y: 465, w: 185, h: 16, breakable: true, maxHp: 80 },
    ],
    pillars: [
      { x: 505, y: 485, w: 44, h: 100, breakable: true, maxHp: 85 },
      { x: 731, y: 485, w: 44, h: 100, breakable: true, maxHp: 85 },
    ],
    jumpPads: [
      { x: 365, y: GROUND_Y - 8, w: 74, boostVy: -1060 },
      { x: 841, y: GROUND_Y - 8, w: 74, boostVy: -1060 },
    ],
  },
  citadel: {
    id: 'citadel',
    name: 'Obsidian Citadel',
    subtitle: 'Twin Breakable Cover Pillars, Multi-Tier Platforms & Center Vent',
    accentColor: '#fb923c',
    platforms: [
      { x: 485, y: 310, w: 310, h: 16, breakable: true, maxHp: 120 },
      { x: 120, y: 360, w: 195, h: 16, breakable: true, maxHp: 85 },
      { x: 965, y: 360, w: 195, h: 16, breakable: true, maxHp: 85 },
    ],
    pillars: [
      { x: 350, y: 445, w: 56, h: 140, breakable: true, maxHp: 120 },
      { x: 874, y: 445, w: 56, h: 140, breakable: true, maxHp: 120 },
    ],
    jumpPads: [{ x: 602, y: GROUND_Y - 8, w: 76, boostVy: -1040 }],
  },
};

export interface ClassSpec {
  id: PowerClass;
  name: string;
  title: string;
  summary: string;
  accentHex: string;
  secondaryHex: string;
  speed: number;
  maxHp: number;
  dashCooldown: number;
  blastCooldown: number;
  meleeDamage: number;
  blastDamage: number;
  ultDamage: number;
  energyGainRate: number;
  moves: {
    melee: string;
    blast: string;
    dash: string;
    ultimate: string;
    special: string;
  };
  stats: {
    speed: number;
    power: number;
    control: number;
  };
}

export const CLASS_SPECS: Record<PowerClass, ClassSpec> = {
  lightning: {
    id: 'lightning',
    name: 'Lightning Striker',
    title: 'High-Velocity Tempest',
    summary: 'Ultra-fast teleport dashes, rapid chain-lightning combos, and piercing rail-thunder strikes.',
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    speed: 470,
    maxHp: 210,
    dashCooldown: 1.15,
    blastCooldown: 1.05,
    meleeDamage: 12,
    blastDamage: 18,
    ultDamage: 66,
    energyGainRate: 1.2,
    moves: {
      melee: 'Chain-Lightning Combo (4-hit shock arc)',
      blast: 'Volt Spear (fast piercing electric bolt)',
      dash: 'Flash Blink (short-CD teleport + stun spark)',
      ultimate: 'Tempest Rail-Storm (sky bolts + lightning rail)',
      special: '3rd & 4th hits arc chain-lightning for extra speed',
    },
    stats: {
      speed: 5,
      power: 3,
      control: 4,
    },
  },
  solar: {
    id: 'solar',
    name: 'Solar Blazer',
    title: 'Pyroclastic Juggernaut',
    summary: 'Massive explosive fireballs, airborne Meteor Slam shockwaves, and a screen-wide Plasma Beam.',
    accentHex: '#fb923c',
    secondaryHex: '#fde047',
    speed: 385,
    maxHp: 245,
    dashCooldown: 1.95,
    blastCooldown: 1.65,
    meleeDamage: 15,
    blastDamage: 28,
    ultDamage: 76,
    energyGainRate: 1.0,
    moves: {
      melee: 'Blazing Strikes + Air Meteor Slam',
      blast: 'Solar Fireball (huge splash detonation)',
      dash: 'Flare Warp (fiery blink behind target)',
      ultimate: 'Supernova Plasma Beam (full-arena laser)',
      special: 'Press J in mid-air for blazing Meteor Slam',
    },
    stats: {
      speed: 3,
      power: 5,
      control: 3,
    },
  },
  shadow: {
    id: 'shadow',
    name: 'Shadow Void',
    title: 'Gravitational Tactician',
    summary: 'Black-hole vortex orbs that pull foes in, attacking shadow clones on dash, and a Void Counter-Shield.',
    accentHex: '#a78bfa',
    secondaryHex: '#e879f9',
    speed: 420,
    maxHp: 225,
    dashCooldown: 1.75,
    blastCooldown: 2.0,
    meleeDamage: 13,
    blastDamage: 20,
    ultDamage: 72,
    energyGainRate: 1.1,
    moves: {
      melee: 'Phantom Slash Combo (wide void arcs)',
      blast: 'Black-Hole Pull (gravity orb drags enemy)',
      dash: 'Clone Shift (leaves attacking Shadow Clone)',
      ultimate: 'Event Horizon Collapse (vortex + void implosion)',
      special: 'Timed S block triggers Counter-Shield reflect',
    },
    stats: {
      speed: 4,
      power: 4,
      control: 5,
    },
  },
};

export const CLASS_LIST: PowerClass[] = ['lightning', 'solar', 'shadow'];

export interface DifficultySpec {
  id: Difficulty;
  label: string;
  summary: string;
  reactionDelay: number;
  blockChance: number;
  dodgeProjectileChance: number;
  comboFollowupChance: number;
  useUltimateChance: number;
  dashBehindChance: number;
  aggression: number;
  hpMult: number;
  damageMult: number;
}

export const DIFFICULTY_SPECS: Record<Difficulty, DifficultySpec> = {
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    summary: 'Telegraphed attacks and light defense. Ideal for learning combos.',
    reactionDelay: 0.42,
    blockChance: 0.16,
    dodgeProjectileChance: 0.14,
    comboFollowupChance: 0.35,
    useUltimateChance: 0.4,
    dashBehindChance: 0.15,
    aggression: 0.52,
    hpMult: 0.9,
    damageMult: 0.78,
  },
  challenger: {
    id: 'challenger',
    label: 'Challenger',
    summary: 'Balanced spacing, projectile pressure, and solid combo punishes.',
    reactionDelay: 0.21,
    blockChance: 0.45,
    dodgeProjectileChance: 0.48,
    comboFollowupChance: 0.72,
    useUltimateChance: 0.78,
    dashBehindChance: 0.46,
    aggression: 0.76,
    hpMult: 1.05,
    damageMult: 0.96,
  },
  boss: {
    id: 'boss',
    label: 'Boss Mode',
    summary: 'Reads projectiles, blocks strings, teleports behind you, and chains Ultimates.',
    reactionDelay: 0.08,
    blockChance: 0.76,
    dodgeProjectileChance: 0.85,
    comboFollowupChance: 0.92,
    useUltimateChance: 0.96,
    dashBehindChance: 0.78,
    aggression: 0.94,
    hpMult: 1.28,
    damageMult: 1.12,
  },
};

export interface StatSpec {
  key: keyof StatAllocation;
  code: string;
  name: string;
  description: string;
  effectPerPoint: string;
}

export const STAT_SPECS: StatSpec[] = [
  {
    key: 'str',
    code: 'STR',
    name: 'Strength',
    description: 'Increases melee combo punches, kicks, wall-kicks, and Meteor Slam impact.',
    effectPerPoint: '+6% Melee Damage',
  },
  {
    key: 'agi',
    code: 'AGI',
    name: 'Agility',
    description: 'Boosts running speed, jump height, wall-jump burst, and dash recovery.',
    effectPerPoint: '+3.5% Speed & Dash CD',
  },
  {
    key: 'vit',
    code: 'VIT',
    name: 'Vitality',
    description: 'Reinforces maximum HP and strengthens shield damage reduction.',
    effectPerPoint: '+16 Max HP & +1% Block',
  },
  {
    key: 'foc',
    code: 'FOC',
    name: 'Focus',
    description: 'Enhances Energy Blasts, Nova/Ultimate damage, and Energy charge rate.',
    effectPerPoint: '+6% Power & +5% Energy',
  },
];

export interface SkillSpec {
  id: SkillId;
  name: string;
  kind: 'Active · Key O' | 'Passive' | 'Mobility';
  cost: number;
  summary: string;
  detail: string;
}

export const SKILL_SPECS: SkillSpec[] = [
  {
    id: 'shockwave_nova',
    name: 'Shockwave Nova',
    kind: 'Active · Key O',
    cost: 1,
    summary: 'Unleash a 360° Aether pulse that knocks enemies back and reflects projectiles.',
    detail: 'Press O (or tap Nova) anytime off cooldown (4.5s) to break pressure and deflect blasts.',
  },
  {
    id: 'triple_jump',
    name: 'Sky Strider',
    kind: 'Mobility',
    cost: 1,
    summary: 'Gain a 3rd mid-air jump and amplified wall-jump propulsion.',
    detail: 'Dominate elevated platforms, dodge beams vertically, and chain aerial combos.',
  },
  {
    id: 'wall_ambush',
    name: 'Phantom Wall-Ambush',
    kind: 'Passive',
    cost: 1,
    summary: 'Attacking (J) off a Wall-Hang triggers a high-speed +55% crit ambush dive.',
    detail: 'Hang on arena walls or stone pillars, then press J to rocket into a critical strike.',
  },
  {
    id: 'aether_drain',
    name: 'Vampiric Aether Drain',
    kind: 'Passive',
    cost: 1,
    summary: 'Restore 15% of damage dealt as HP on 3+ hit combos and Ultimate hits.',
    detail: 'Rewards aggressive combo strings with sustained healing deep in the Tower.',
  },
  {
    id: 'twin_cast',
    name: 'Twin-Cast Overcharge',
    kind: 'Passive',
    cost: 2,
    summary: 'Energy Blast (K) fires a second volley or twin plasma/gravity projectile.',
    detail: 'Lightning fires dual angled spears, Solar launches a double fireball, Shadow splits twin orbs.',
  },
  {
    id: 'second_wind',
    name: 'Aether Second Wind',
    kind: 'Passive',
    cost: 2,
    summary: 'Once per battle, survive a fatal blow with an explosion, 30% HP, and +50 Energy.',
    detail: 'Automatically blasts the opponent away on lethal impact for a dramatic comeback.',
  },
];

export const STAT_POINT_COIN_COST = 75;
export const SKILL_POINT_COIN_COST = 140;

export interface UpgradeSpec {
  key: keyof UpgradeLevels;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  bonusPerLevelLabel: string;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'vitality',
    name: 'Aether Vitality',
    description: 'Reinforces core hull integrity for Endless Tower battles.',
    maxLevel: 8,
    baseCost: 50,
    costStep: 45,
    bonusPerLevelLabel: '+22 Max HP',
  },
  {
    key: 'kinetic',
    name: 'Kinetic Force',
    description: 'Amplifies melee combo punches, kicks, and Meteor Slam impact.',
    maxLevel: 8,
    baseCost: 60,
    costStep: 50,
    bonusPerLevelLabel: '+9% Melee Damage',
  },
  {
    key: 'plasma',
    name: 'Plasma Output',
    description: 'Supercharges Energy Blasts, Shadow Clones, and Ultimate powers.',
    maxLevel: 8,
    baseCost: 65,
    costStep: 55,
    bonusPerLevelLabel: '+10% Power Damage',
  },
  {
    key: 'flux',
    name: 'Flux Surge',
    description: 'Accelerates Energy Bar charge rate and lowers dash cooldown.',
    maxLevel: 6,
    baseCost: 70,
    costStep: 60,
    bonusPerLevelLabel: '+12% Energy & Speed',
  },
  {
    key: 'aegis',
    name: 'Aegis Core',
    description: 'Improves shield block mitigation and Void Counter-Shield strike.',
    maxLevel: 6,
    baseCost: 55,
    costStep: 45,
    bonusPerLevelLabel: '+4% Block Reduction',
  },
];

export function getUpgradeCost(spec: UpgradeSpec, currentLevel: number): number {
  return spec.baseCost + currentLevel * spec.costStep;
}

export const TOWER_TITLES = [
  'Initiate',
  'Striker',
  'Vanguard',
  'Sentinel',
  'Warden',
  'Harbinger',
  'Sovereign',
  'Archon',
  'Apex',
];

export function getTowerFloorConfig(floor: number): {
  botClass: PowerClass;
  arenaId: ArenaId;
  difficulty: Difficulty;
  botName: string;
  hpMult: number;
  damageMult: number;
  coinReward: number;
  statPointsReward: number;
  skillPointsReward: number;
  isBossFloor: boolean;
} {
  const isBossFloor = floor % 3 === 0;
  const botClass = CLASS_LIST[(floor - 1) % CLASS_LIST.length];
  const arenaId = isBossFloor
    ? 'citadel'
    : ARENA_LIST[(floor - 1) % ARENA_LIST.length];

  let difficulty: Difficulty = 'rookie';
  if (floor >= 5 || isBossFloor) {
    difficulty = floor >= 6 || (isBossFloor && floor >= 3) ? 'boss' : 'challenger';
  } else if (floor >= 2) {
    difficulty = 'challenger';
  }

  const titleIndex = Math.min(TOWER_TITLES.length - 1, Math.floor((floor - 1) / 2));
  const classShort =
    botClass === 'lightning' ? 'Volt' : botClass === 'solar' ? 'Solar' : 'Void';
  const botName = isBossFloor
    ? `Floor ${floor} Boss · ${classShort} ${TOWER_TITLES[titleIndex]}`
    : `Floor ${floor} · Crimson ${classShort}`;

  const hpMult = 0.85 + floor * 0.11 + (isBossFloor ? 0.25 : 0);
  const damageMult = 0.78 + floor * 0.06 + (isBossFloor ? 0.12 : 0);
  const coinReward = 50 + floor * 22 + (isBossFloor ? 55 : 0);
  const statPointsReward = isBossFloor ? 3 : 2;
  const skillPointsReward = 1;

  return {
    botClass,
    arenaId,
    difficulty,
    botName,
    hpMult,
    damageMult,
    coinReward,
    statPointsReward,
    skillPointsReward,
    isBossFloor,
  };
}
