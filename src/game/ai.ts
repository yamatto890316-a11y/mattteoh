import { DIFFICULTY_SPECS } from './constants';
import { Difficulty, Fighter, InputState, Projectile, RuntimePillar } from './types';

export class BotAI {
  private decisionTimer = 0;
  private holdBlockTimer = 0;
  private strafeDir: -1 | 0 | 1 = 0;

  public reset(): void {
    this.decisionTimer = 0.2;
    this.holdBlockTimer = 0;
    this.strafeDir = 0;
  }

  public computeInput(
    bot: Fighter,
    player: Fighter,
    projectiles: Projectile[],
    pillars: RuntimePillar[],
    difficulty: Difficulty,
    dt: number
  ): InputState {
    const spec = DIFFICULTY_SPECS[difficulty];

    const input: InputState = {
      left: this.strafeDir === -1,
      right: this.strafeDir === 1,
      up: false,
      down: this.holdBlockTimer > 0,
      melee: false,
      blast: false,
      dash: false,
      skill: false,
      ultimate: false,
    };

    if (this.holdBlockTimer > 0) {
      this.holdBlockTimer -= dt;
      input.left = false;
      input.right = false;
      input.down = true;
    }

    const dx = player.x - bot.x;
    const dy = player.y - bot.y;
    const dist = Math.abs(dx);
    const dirToPlayer: 1 | -1 = dx >= 0 ? 1 : -1;

    // If bot is wall-hanging, leap off toward player or attack!
    if (bot.wallSlideDir !== 0 && !bot.grounded) {
      input.up = true;
      input.left = dirToPlayer === -1;
      input.right = dirToPlayer === 1;
      if (dist < 220 && Math.random() < 0.35) {
        input.melee = true;
      }
      return input;
    }

    // Navigate around intact solid obstacle pillars blocking the bot's path
    const blockedByPillar = pillars.some((pl) => {
      if (pl.broken) return false;
      const botNearY = bot.y > pl.y + 10;
      const inFront =
        dirToPlayer === 1
          ? pl.x > bot.x && pl.x - bot.x < 90
          : pl.x + pl.w < bot.x && bot.x - (pl.x + pl.w) < 90;
      return botNearY && inFront;
    });

    if (blockedByPillar && bot.jumpsLeft > 0) {
      this.strafeDir = dirToPlayer;
      input.left = dirToPlayer === -1;
      input.right = dirToPlayer === 1;
      input.up = true;
      return input;
    }

    const incomingProj = projectiles.find((p) => {
      if (p.ownerId === bot.id) return false;
      const pdx = bot.x - p.x;
      const approaching = (p.vx > 0 && pdx > 0) || (p.vx < 0 && pdx < 0);
      const pdist = Math.abs(pdx);
      return approaching && pdist < 280 && Math.abs(bot.y - 46 - p.y) < 115;
    });

    this.decisionTimer -= dt;
    if (this.decisionTimer > 0) {
      return input;
    }

    this.decisionTimer = spec.reactionDelay * (0.75 + Math.random() * 0.5);

    // 1. Reactive Projectile Defense
    if (incomingProj && Math.random() < spec.dodgeProjectileChance) {
      if (bot.dashCooldown <= 0 && Math.random() < 0.55) {
        input.dash = true;
        return input;
      }
      if (bot.jumpsLeft > 0 && Math.random() < 0.65) {
        input.up = true;
        this.strafeDir = dirToPlayer;
        input.left = dirToPlayer === -1;
        input.right = dirToPlayer === 1;
        return input;
      }
      this.holdBlockTimer = 0.36;
      input.down = true;
      input.left = false;
      input.right = false;
      return input;
    }

    // 2. Reactive Block against close melee or Ultimate charge
    const playerAttackingClose =
      dist < 135 &&
      Math.abs(dy) < 90 &&
      (player.action === 'melee1' ||
        player.action === 'melee2' ||
        player.action === 'melee3' ||
        player.action === 'melee4' ||
        player.action === 'meteor_slam');

    const playerUlting = player.action === 'ultimate';

    if (playerUlting && Math.random() < spec.dodgeProjectileChance) {
      if (bot.dashCooldown <= 0) {
        input.dash = true;
        return input;
      }
      if (bot.jumpsLeft > 0) {
        input.up = true;
        return input;
      }
      this.holdBlockTimer = 0.5;
      input.down = true;
      return input;
    }

    if (playerAttackingClose && Math.random() < spec.blockChance) {
      this.holdBlockTimer = bot.powerClass === 'shadow' ? 0.38 : 0.32;
      input.down = true;
      input.left = false;
      input.right = false;
      return input;
    }

    // 3. Vertical pursuit: if player is significantly higher on a platform, jump up!
    if (dy < -85 && bot.jumpsLeft > 0 && Math.random() < 0.72) {
      this.strafeDir = dirToPlayer;
      input.left = dirToPlayer === -1;
      input.right = dirToPlayer === 1;
      input.up = true;
      return input;
    }

    // If bot is high on a platform and player is directly underneath, drop down!
    if (dy > 95 && bot.onPlatform && dist < 240 && Math.random() < 0.5) {
      input.down = true;
      input.up = true; // S + W drops through platform
      return input;
    }

    // 4. Unleash Ultimate when energy bar is full and roughly aligned vertically
    if (
      bot.energy >= bot.maxEnergy &&
      dist < 760 &&
      Math.abs(dy) < 110 &&
      Math.random() < spec.useUltimateChance
    ) {
      this.strafeDir = dirToPlayer;
      input.ultimate = true;
      return input;
    }

    // 5. Solar Blazer airborne Meteor Slam opportunity
    if (
      bot.powerClass === 'solar' &&
      !bot.grounded &&
      dist < 140 &&
      bot.y < player.y - 60 &&
      Math.random() < spec.aggression
    ) {
      input.melee = true;
      return input;
    }

    // 6. Close Range Melee Combat & Combo Chaining
    if (dist < 105 && Math.abs(dy) < 80) {
      this.strafeDir = dirToPlayer;
      const inCombo =
        bot.action === 'melee1' || bot.action === 'melee2' || bot.action === 'melee3';
      if (inCombo) {
        if (Math.random() < spec.comboFollowupChance) {
          input.melee = true;
          return input;
        }
      } else if (Math.random() < spec.aggression) {
        if (bot.powerClass === 'solar' && bot.grounded && Math.random() < 0.2) {
          input.up = true;
          return input;
        }
        input.melee = true;
        return input;
      } else if (Math.random() < spec.dashBehindChance && bot.dashCooldown <= 0) {
        input.dash = true;
        return input;
      } else {
        this.strafeDir = (dirToPlayer * -1) as 1 | -1;
      }
      return input;
    }

    // 7. Mid-Range Tactics (105..440px)
    if (dist < 440) {
      if (bot.dashCooldown <= 0 && Math.random() < spec.dashBehindChance * 0.72) {
        input.dash = true;
        return input;
      }

      if (
        bot.blastCooldown <= 0 &&
        Math.abs(dy) < 100 &&
        Math.random() < spec.aggression * 0.52
      ) {
        this.strafeDir = 0;
        input.blast = true;
        return input;
      }

      this.strafeDir = dirToPlayer;
      if (bot.grounded && Math.random() < 0.22) {
        input.up = true;
      }
      return input;
    }

    // 8. Long Range (>440px)
    if (bot.blastCooldown <= 0 && Math.abs(dy) < 120 && Math.random() < 0.45) {
      input.blast = true;
      return input;
    }
    if (bot.dashCooldown <= 0 && Math.random() < spec.dashBehindChance * 0.55) {
      input.dash = true;
      return input;
    }
    this.strafeDir = dirToPlayer;
    if (bot.grounded && Math.random() < 0.16) {
      input.up = true;
    }
    return input;
  }
}
