import { Fighter, FighterAction, SkeletonPose, Vec2 } from './types';

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function limbEnd(origin: Vec2, angleDeg: number, length: number, facing: 1 | -1): Vec2 {
  const a = rad(angleDeg);
  return {
    x: origin.x + Math.sin(a) * length * facing,
    y: origin.y + Math.cos(a) * length,
  };
}

export function createInitialScarf(x: number, y: number): Vec2[] {
  return Array.from({ length: 5 }, (_, i) => ({ x: x - i * 8, y: y - 76 }));
}

export function updateScarfPhysics(
  nodes: Vec2[],
  anchor: Vec2,
  facing: 1 | -1,
  vx: number,
  vy: number,
  dt: number,
  time: number
): void {
  if (nodes.length === 0) return;
  nodes[0].x = anchor.x - facing * 4;
  nodes[0].y = anchor.y;

  const segLen = 9.5;
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const curr = nodes[i];

    // Flutter & trailing velocity
    const windX = -facing * 90 - vx * 0.28;
    const flutterY = Math.sin(time * 13 + i * 1.1) * 32 - vy * 0.14 + 14;
    curr.x += windX * dt;
    curr.y += flutterY * dt;

    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    curr.x = prev.x + (dx / dist) * segLen;
    curr.y = prev.y + (dy / dist) * segLen;
  }
}

interface JointAngles {
  torsoLean: number; // deg forward (+) or back (-)
  pelvisDrop: number; // vertical shift (+ lowers stance)
  lUpperArm: number;
  lForeArm: number;
  rUpperArm: number;
  rForeArm: number;
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
}

function getPoseAngles(action: FighterAction, t: number, animTime: number, vy: number): JointAngles {
  const p = Math.min(1, Math.max(0, t));
  const breathe = Math.sin(animTime * 4.2);

  switch (action) {
    case 'idle':
      return {
        torsoLean: 8 + breathe * 2,
        pelvisDrop: 4 + breathe * 2,
        lUpperArm: -28 + breathe * 4,
        lForeArm: 65,
        rUpperArm: 42 - breathe * 4,
        rForeArm: 108,
        lThigh: -22,
        lShin: -28,
        rThigh: 24,
        rShin: 10,
      };

    case 'run': {
      const cycle = animTime * 15;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      return {
        torsoLean: 24,
        pelvisDrop: 6 + Math.abs(c) * 4,
        lUpperArm: s * 58,
        lForeArm: s * 58 + 56,
        rUpperArm: -s * 58,
        rForeArm: -s * 58 + 56,
        lThigh: -s * 52 + 8,
        lShin: -s * 52 - (s > 0 ? 48 : 8),
        rThigh: s * 52 + 8,
        rShin: s * 52 - (s < 0 ? 48 : 8),
      };
    }

    case 'jump': {
      const tuck = vy < -250 ? 1 : 0.4;
      return {
        torsoLean: 12,
        pelvisDrop: -4,
        lUpperArm: -55,
        lForeArm: -10,
        rUpperArm: 68,
        rForeArm: 125,
        lThigh: 48 * tuck,
        lShin: -45 * tuck,
        rThigh: -18,
        rShin: -58,
      };
    }

    case 'fall':
      return {
        torsoLean: 14,
        pelvisDrop: 0,
        lUpperArm: -72,
        lForeArm: -35,
        rUpperArm: 65,
        rForeArm: 105,
        lThigh: 28,
        lShin: -18,
        rThigh: -24,
        rShin: -44,
      };

    case 'wall_hang':
      // Gripping the wall surface with upper arm and bracing knees against the wall!
      return {
        torsoLean: -10,
        pelvisDrop: 4,
        lUpperArm: -155,
        lForeArm: -170,
        rUpperArm: -55,
        rForeArm: -115,
        lThigh: -62,
        lShin: 18,
        rThigh: -25,
        rShin: 12,
      };

    case 'nova_burst': {
      const expand = Math.sin(p * Math.PI);
      return {
        torsoLean: -8 * expand,
        pelvisDrop: 2,
        lUpperArm: -115 - expand * 25,
        lForeArm: -105 - expand * 15,
        rUpperArm: 115 + expand * 25,
        rForeArm: 105 + expand * 15,
        lThigh: -36,
        lShin: -24,
        rThigh: 36,
        rShin: 24,
      };
    }

    case 'block':
      return {
        torsoLean: -4,
        pelvisDrop: 10,
        lUpperArm: 52,
        lForeArm: 145,
        rUpperArm: 64,
        rForeArm: 155,
        lThigh: -32,
        lShin: -40,
        rThigh: 34,
        rShin: 12,
      };

    case 'melee1': {
      // Snap fast jab
      const snap = Math.sin(p * Math.PI);
      return {
        torsoLean: 18 + snap * 14,
        pelvisDrop: 7,
        lUpperArm: -42,
        lForeArm: 22,
        rUpperArm: 35 + snap * 62,
        rForeArm: 88 + snap * 6,
        lThigh: -34,
        lShin: -38,
        rThigh: 36,
        rShin: 16,
      };
    }

    case 'melee2': {
      // Heavy cross hook
      const snap = Math.sin(p * Math.PI);
      return {
        torsoLean: 22 + snap * 18,
        pelvisDrop: 9,
        lUpperArm: 20 + snap * 76,
        lForeArm: 75 + snap * 22,
        rUpperArm: -55,
        rForeArm: 15,
        lThigh: -40,
        lShin: -42,
        rThigh: 42,
        rShin: 18,
      };
    }

    case 'melee3': {
      // Spinning high snap kick
      const snap = Math.sin(p * Math.PI);
      return {
        torsoLean: -18 * snap + 6,
        pelvisDrop: 2,
        lUpperArm: -65,
        lForeArm: -20,
        rUpperArm: 50,
        rForeArm: 95,
        lThigh: -14,
        lShin: -16,
        rThigh: 25 + snap * 88,
        rShin: 20 + snap * 88,
      };
    }

    case 'melee4': {
      // Finisher rising uppercut / power strike
      const snap = Math.sin(p * Math.PI);
      return {
        torsoLean: 26 - snap * 12,
        pelvisDrop: 10 - snap * 14,
        lUpperArm: -60,
        lForeArm: -12,
        rUpperArm: 30 + snap * 120,
        rForeArm: 70 + snap * 95,
        lThigh: -30,
        lShin: -45,
        rThigh: 48,
        rShin: 12,
      };
    }

    case 'meteor_slam':
      return {
        torsoLean: 42,
        pelvisDrop: 12,
        lUpperArm: 120,
        lForeArm: 70,
        rUpperArm: 135,
        rForeArm: 85,
        lThigh: 55,
        lShin: -25,
        rThigh: -30,
        rShin: -65,
      };

    case 'blast': {
      // Twin-palm energy blast thrust
      const thrust = p < 0.35 ? p / 0.35 : 1;
      return {
        torsoLean: -10 + thrust * 28,
        pelvisDrop: 9,
        lUpperArm: -35 + thrust * 120,
        lForeArm: -10 + thrust * 102,
        rUpperArm: -20 + thrust * 112,
        rForeArm: 5 + thrust * 90,
        lThigh: -36,
        lShin: -42,
        rThigh: 38,
        rShin: 12,
      };
    }

    case 'dash':
      return {
        torsoLean: 52,
        pelvisDrop: 14,
        lUpperArm: -78,
        lForeArm: -95,
        rUpperArm: -58,
        rForeArm: -75,
        lThigh: -52,
        lShin: -78,
        rThigh: 44,
        rShin: -12,
      };

    case 'ultimate': {
      // Charge back then unleash
      const fire = p > 0.3 ? Math.min(1, (p - 0.3) / 0.16) : 0;
      return {
        torsoLean: -20 + fire * 42,
        pelvisDrop: 12,
        lUpperArm: -65 + fire * 155,
        lForeArm: -35 + fire * 128,
        rUpperArm: -50 + fire * 145,
        rForeArm: -20 + fire * 115,
        lThigh: -44,
        lShin: -48,
        rThigh: 46,
        rShin: 16,
      };
    }

    case 'counter_strike':
      return {
        torsoLean: 32,
        pelvisDrop: 6,
        lUpperArm: -70,
        lForeArm: -30,
        rUpperArm: 105,
        rForeArm: 95,
        lThigh: -42,
        lShin: -46,
        rThigh: 48,
        rShin: 22,
      };

    case 'hitstun':
      return {
        torsoLean: -28,
        pelvisDrop: 4,
        lUpperArm: -52,
        lForeArm: -18,
        rUpperArm: 35,
        rForeArm: 72,
        lThigh: -20,
        lShin: -32,
        rThigh: 18,
        rShin: -12,
      };

    case 'ko':
      return {
        torsoLean: -78,
        pelvisDrop: 46,
        lUpperArm: -115,
        lForeArm: -95,
        rUpperArm: -55,
        rForeArm: -35,
        lThigh: 35,
        lShin: 65,
        rThigh: 65,
        rShin: 82,
      };

    case 'victory': {
      const pulse = Math.sin(animTime * 6) * 6;
      return {
        torsoLean: -4,
        pelvisDrop: 0,
        lUpperArm: -145 + pulse,
        lForeArm: -165 + pulse,
        rUpperArm: 145 - pulse,
        rForeArm: 165 - pulse,
        lThigh: -20,
        lShin: -22,
        rThigh: 22,
        rShin: 18,
      };
    }
  }
}

export function buildSkeletonPose(
  x: number,
  y: number,
  facing: 1 | -1,
  action: FighterAction,
  actionProgress: number,
  animTime: number,
  vy: number,
  scarfNodes: Vec2[]
): SkeletonPose {
  const ang = getPoseAngles(action, actionProgress, animTime, vy);

  const pelvis: Vec2 = {
    x,
    y: y - 46 + ang.pelvisDrop,
  };

  const spineLen = 30;
  const leanRad = rad(ang.torsoLean);
  const neck: Vec2 = {
    x: pelvis.x + Math.sin(leanRad) * spineLen * facing,
    y: pelvis.y - Math.cos(leanRad) * spineLen,
  };

  const head: Vec2 = {
    x: neck.x + Math.sin(leanRad) * 12 * facing,
    y: neck.y - Math.cos(leanRad) * 12,
  };

  const lShoulder: Vec2 = { x: neck.x - facing * 3, y: neck.y + 4 };
  const rShoulder: Vec2 = { x: neck.x + facing * 3, y: neck.y + 4 };

  const upperArmLen = 19;
  const foreArmLen = 19;
  const thighLen = 23;
  const shinLen = 23;

  const lElbow = limbEnd(lShoulder, ang.lUpperArm, upperArmLen, facing);
  const lHand = limbEnd(lElbow, ang.lForeArm, foreArmLen, facing);

  const rElbow = limbEnd(rShoulder, ang.rUpperArm, upperArmLen, facing);
  const rHand = limbEnd(rElbow, ang.rForeArm, foreArmLen, facing);

  const lKnee = limbEnd(pelvis, ang.lThigh, thighLen, facing);
  const lFoot = limbEnd(lKnee, ang.lShin, shinLen, facing);

  const rKnee = limbEnd(pelvis, ang.rThigh, thighLen, facing);
  const rFoot = limbEnd(rKnee, ang.rShin, shinLen, facing);

  return {
    x,
    y,
    facing,
    head,
    neck,
    pelvis,
    lShoulder,
    lElbow,
    lHand,
    rShoulder,
    rElbow,
    rHand,
    lKnee,
    lFoot,
    rKnee,
    rFoot,
    scarf: scarfNodes.map((n) => ({ x: n.x, y: n.y })),
  };
}

export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  pose: SkeletonPose,
  coreColor: string,
  glowColor: string,
  accentColor: string,
  alpha = 1,
  lineWidth = 5.5,
  isGhost = false
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Flowing energy headband/scarf
  if (pose.scarf.length > 1) {
    ctx.beginPath();
    ctx.moveTo(pose.scarf[0].x, pose.scarf[0].y);
    for (let i = 1; i < pose.scarf.length; i++) {
      ctx.lineTo(pose.scarf[i].x, pose.scarf[i].y);
    }
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = isGhost ? 3 : 4;
    if (!isGhost) {
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
  }

  const drawLimbPath = () => {
    ctx.beginPath();
    // Back arm & back leg first
    ctx.moveTo(pose.lShoulder.x, pose.lShoulder.y);
    ctx.lineTo(pose.lElbow.x, pose.lElbow.y);
    ctx.lineTo(pose.lHand.x, pose.lHand.y);

    ctx.moveTo(pose.pelvis.x, pose.pelvis.y);
    ctx.lineTo(pose.lKnee.x, pose.lKnee.y);
    ctx.lineTo(pose.lFoot.x, pose.lFoot.y);

    // Torso
    ctx.moveTo(pose.pelvis.x, pose.pelvis.y);
    ctx.lineTo(pose.neck.x, pose.neck.y);

    // Front leg & front arm
    ctx.moveTo(pose.pelvis.x, pose.pelvis.y);
    ctx.lineTo(pose.rKnee.x, pose.rKnee.y);
    ctx.lineTo(pose.rFoot.x, pose.rFoot.y);

    ctx.moveTo(pose.rShoulder.x, pose.rShoulder.y);
    ctx.lineTo(pose.rElbow.x, pose.rElbow.y);
    ctx.lineTo(pose.rHand.x, pose.rHand.y);
  };

  // Outer neon aura pass
  drawLimbPath();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = lineWidth + (isGhost ? 2 : 4.5);
  if (!isGhost) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
  }
  ctx.stroke();

  // Inner bright core pass
  if (!isGhost) {
    ctx.shadowBlur = 4;
    drawLimbPath();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, lineWidth - 2.4);
    ctx.stroke();
  }

  // Head
  ctx.beginPath();
  ctx.arc(pose.head.x, pose.head.y, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = isGhost ? glowColor : '#090e1a';
  ctx.fill();
  ctx.lineWidth = isGhost ? 2.5 : 3.5;
  ctx.strokeStyle = isGhost ? glowColor : coreColor;
  if (!isGhost) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;
  }
  ctx.stroke();

  // Glowing visor eye strip on head
  if (!isGhost) {
    ctx.shadowBlur = 8;
    ctx.shadowColor = accentColor;
    ctx.beginPath();
    ctx.moveTo(pose.head.x + pose.facing * 2, pose.head.y - 2);
    ctx.lineTo(pose.head.x + pose.facing * 9.5, pose.head.y - 1);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFighterComplete(ctx: CanvasRenderingContext2D, f: Fighter): SkeletonPose {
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

  // 1. Trailing motion blur afterimages
  for (const ghost of f.afterimages) {
    drawSkeleton(
      ctx,
      ghost.pose,
      ghost.color,
      ghost.color,
      ghost.accentColor,
      ghost.alpha * 0.45,
      ghost.lineWidth,
      true
    );
  }

  // 2. Ground contact shadow
  ctx.save();
  const heightAboveGround = Math.max(0, 585 - f.y);
  const shadowScale = Math.max(0.35, 1 - heightAboveGround / 380);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(f.x, 588, 28 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Full energy aura ring when Ultimate is charged (100%)
  if (f.energy >= f.maxEnergy && f.action !== 'ko') {
    ctx.save();
    const pulse = 0.55 + Math.sin(f.animTime * 11) * 0.25;
    const grad = ctx.createRadialGradient(
      f.x,
      f.y - 46,
      8,
      f.x,
      f.y - 46,
      54
    );
    grad.addColorStop(0, `${f.accentColor}44`);
    grad.addColorStop(0.6, `${f.glowColor}22`);
    grad.addColorStop(1, 'transparent');
    ctx.globalAlpha = pulse;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 46, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Melee kinetic slash arc overlay
  if (
    (f.action === 'melee1' ||
      f.action === 'melee2' ||
      f.action === 'melee3' ||
      f.action === 'melee4' ||
      f.action === 'counter_strike') &&
    progress > 0.15 &&
    progress < 0.85
  ) {
    ctx.save();
    const arcAlpha = Math.sin(((progress - 0.15) / 0.7) * Math.PI);
    ctx.globalAlpha = arcAlpha * 0.85;
    ctx.strokeStyle = f.action === 'melee4' ? f.accentColor : f.coreColor;
    ctx.shadowColor = f.accentColor;
    ctx.shadowBlur = 16;
    ctx.lineWidth = f.action === 'melee4' ? 7 : 4.5;
    ctx.beginPath();
    const cx = f.x + f.facing * 24;
    const cy = f.y - 52;
    const radius = f.action === 'melee3' || f.action === 'melee4' ? 46 : 34;
    if (f.facing === 1) {
      ctx.arc(cx, cy, radius, -1.1, 0.95);
    } else {
      ctx.arc(cx, cy, radius, Math.PI - 0.95, Math.PI + 1.1);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 5. Meteor Slam blazing cone for Solar Blazer
  if (f.action === 'meteor_slam' && f.slamActive) {
    ctx.save();
    const grad = ctx.createRadialGradient(f.x, f.y - 32, 6, f.x, f.y - 32, 56);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.45, '#f97316cc');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 32, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. Draw main articulated stickman
  const flashHit = f.action === 'hitstun' && Math.floor(f.animTime * 30) % 2 === 0;
  drawSkeleton(
    ctx,
    pose,
    flashHit ? '#ffffff' : f.coreColor,
    flashHit ? '#ffffff' : f.glowColor,
    f.accentColor,
    f.invulnTimer > 0 && f.action === 'dash' ? 0.55 : 1,
    5.6,
    false
  );

  // 7. Block / Counter-Shield Aegis Dome
  if (f.action === 'block') {
    ctx.save();
    const isVoidCounter = f.powerClass === 'shadow' && f.counterWindowTimer > 0;
    const shieldColor = isVoidCounter ? '#e879f9' : f.coreColor;
    const r = isVoidCounter ? 52 : 44;

    ctx.beginPath();
    ctx.arc(f.x + f.facing * 10, f.y - 46, r, -Math.PI * 0.65, Math.PI * 0.65, f.facing === -1);
    ctx.strokeStyle = shieldColor;
    ctx.lineWidth = isVoidCounter ? 5.5 : 3.5;
    ctx.shadowColor = shieldColor;
    ctx.shadowBlur = isVoidCounter ? 22 : 12;
    ctx.stroke();

    // Inner translucent dome fill
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 6, f.y - 46, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = isVoidCounter ? 'rgba(232, 121, 249, 0.16)' : `${f.coreColor}18`;
    ctx.fill();
    ctx.restore();
  }

  return pose;
}
