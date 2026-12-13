import { pickUpgradeDraft, type UpgradeDef, type UpgradeId } from './upgrades';

export const ARENA_W = 480;
export const ARENA_H = 640;
export const COLS = 7;
export const BLOCK_PAD = 8;
export const BLOCK_W = (ARENA_W - BLOCK_PAD * (COLS + 1)) / COLS;
export const BLOCK_H = 38;
export const TOP_OFFSET = 58;
export const LAUNCH_Y = ARENA_H - 34;
export const DANGER_Y = LAUNCH_Y - 38;
export const ORB_RADIUS = 7;

export type BrickKind = 'normal' | 'armored' | 'bomb' | 'bonus-orb';

export interface Brick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: BrickKind;
  color: string;
}

export interface Orb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wallBounces: number;
  piercesLeft: number;
  active: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

export type GamePhase = 'aiming' | 'firing' | 'upgrade' | 'gameover';

export interface PlayerStats {
  orbCount: number;
  baseDamage: number;
  critChance: number;
  chainArcLevel: number;
  pierceLevel: number;
  blastNovaLevel: number;
  ricochetAmpLevel: number;
  speedMultiplier: number;
}

export interface GameState {
  phase: GamePhase;
  wave: number;
  score: number;
  combo: number;
  maxCombo: number;
  launchX: number;
  nextLaunchX: number | null;
  aimAngle: number; // radians, negative Y (upward)
  queuedOrbs: number;
  spawnTimer: number;
  orbs: Orb[];
  bricks: Brick[];
  particles: Particle[];
  arcs: LightningArc[];
  popups: FloatingText[];
  stats: PlayerStats;
  ownedUpgrades: Partial<Record<UpgradeId, number>>;
  upgradeChoices: UpgradeDef[];
  nextId: number;
  seed: number;
  hitEventsThisStep: number;
  shatterEventsThisStep: number;
}

const BRICK_COLORS = ['#22D3EE', '#F43F5E', '#A855F7', '#38BDF8', '#FB923C'];

function nextRand(state: { seed: number }): number {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

export function createInitialState(seed = 20261213): GameState {
  const s: GameState = {
    phase: 'aiming',
    wave: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    launchX: ARENA_W / 2,
    nextLaunchX: null,
    aimAngle: -Math.PI / 2,
    queuedOrbs: 0,
    spawnTimer: 0,
    orbs: [],
    bricks: [],
    particles: [],
    arcs: [],
    popups: [],
    stats: {
      orbCount: 4,
      baseDamage: 1,
      critChance: 0.05,
      chainArcLevel: 0,
      pierceLevel: 0,
      blastNovaLevel: 0,
      ricochetAmpLevel: 0,
      speedMultiplier: 1,
    },
    ownedUpgrades: {},
    upgradeChoices: [],
    nextId: 1,
    seed,
    hitEventsThisStep: 0,
    shatterEventsThisStep: 0,
  };
  return spawnWave(s);
}

export function spawnWave(prev: GameState): GameState {
  const nextWave = prev.wave + 1;
  const rng = { seed: prev.seed ^ (nextWave * 2654435761) };

  // Shift existing bricks down 1 row
  const shifted: Brick[] = prev.bricks.map((b) => ({
    ...b,
    row: b.row + 1,
    y: TOP_OFFSET + (b.row + 1) * (BLOCK_H + BLOCK_PAD),
  }));

  let nextId = prev.nextId;
  const newBricks: Brick[] = [...shifted];

  let placed = 0;
  for (let col = 0; col < COLS; col++) {
    const r = nextRand(rng);
    // Guarantee at least 3 bricks per wave
    if (r < 0.62 || (col >= COLS - 3 && placed < 3)) {
      placed++;
      const kindRoll = nextRand(rng);
      let kind: BrickKind = 'normal';
      let hp = Math.max(1, Math.round(nextWave * 1.45));
      let color = BRICK_COLORS[(nextWave + col) % BRICK_COLORS.length];

      if (kindRoll < 0.14) {
        kind = 'bonus-orb';
        hp = Math.max(1, Math.round(nextWave * 0.8));
        color = '#FACC15';
      } else if (kindRoll < 0.24 && nextWave >= 2) {
        kind = 'bomb';
        hp = Math.max(2, Math.round(nextWave * 1.1));
        color = '#FB923C';
      } else if (kindRoll < 0.42 && nextWave >= 3) {
        kind = 'armored';
        hp = Math.max(3, Math.round(nextWave * 2.2));
        color = '#E2E8F0';
      }

      newBricks.push({
        id: nextId++,
        row: 0,
        col,
        x: BLOCK_PAD + col * (BLOCK_W + BLOCK_PAD),
        y: TOP_OFFSET,
        w: BLOCK_W,
        h: BLOCK_H,
        hp,
        maxHp: hp,
        kind,
        color,
      });
    }
  }

  const reachedDanger = newBricks.some((b) => b.y + b.h >= DANGER_Y);

  return {
    ...prev,
    wave: nextWave,
    bricks: newBricks,
    nextId,
    seed: rng.seed,
    phase: reachedDanger ? 'gameover' : 'aiming',
  };
}

export function clampAimAngle(dx: number, dy: number): number {
  const safeDy = Math.min(-24, dy);
  const raw = Math.atan2(safeDy, dx);
  const minAngle = -Math.PI + 0.16;
  const maxAngle = -0.16;
  return Math.max(minAngle, Math.min(maxAngle, raw));
}

export function launchVolley(state: GameState, angle: number): GameState {
  if (state.phase !== 'aiming') return state;
  return {
    ...state,
    phase: 'firing',
    aimAngle: angle,
    queuedOrbs: state.stats.orbCount,
    spawnTimer: 0,
    nextLaunchX: null,
    combo: 0,
    orbs: [],
  };
}

export function applyUpgrade(state: GameState, id: UpgradeId): GameState {
  const stats = { ...state.stats };
  if (id === 'extra-orbs') stats.orbCount += 2;
  if (id === 'power-core') stats.baseDamage += 1;
  if (id === 'crit-surge') stats.critChance = Math.min(0.85, stats.critChance + 0.2);
  if (id === 'chain-arc') stats.chainArcLevel += 1;
  if (id === 'pierce-shot') stats.pierceLevel += 1;
  if (id === 'blast-nova') stats.blastNovaLevel += 1;
  if (id === 'ricochet-amp') stats.ricochetAmpLevel += 1;
  if (id === 'rapid-fire') stats.speedMultiplier = Math.min(1.6, stats.speedMultiplier + 0.2);

  const ownedUpgrades = {
    ...state.ownedUpgrades,
    [id]: (state.ownedUpgrades[id] || 0) + 1,
  };

  return spawnWave({
    ...state,
    stats,
    ownedUpgrades,
    upgradeChoices: [],
  });
}

export function recallOrbs(state: GameState): GameState {
  if (state.phase !== 'firing') return state;
  const nextX = state.nextLaunchX ?? state.launchX;
  const cleared: GameState = {
    ...state,
    queuedOrbs: 0,
    orbs: [],
    launchX: nextX,
    nextLaunchX: null,
  };
  return finishTurn(cleared);
}

function finishTurn(state: GameState): GameState {
  if (state.wave > 0 && state.wave % 2 === 0) {
    const choices = pickUpgradeDraft(state.ownedUpgrades, state.seed + state.wave * 31);
    return {
      ...state,
      phase: 'upgrade',
      upgradeChoices: choices,
    };
  }
  return spawnWave(state);
}

export function computeAimPreview(
  startX: number,
  startY: number,
  angle: number
): Array<{ x: number; y: number }> {
  let x = startX;
  let y = startY;
  let vx = Math.cos(angle);
  let vy = Math.sin(angle);
  const pts = [{ x, y }];

  for (let bounce = 0; bounce < 2; bounce++) {
    let minT = 9999;
    let hitVertical = false;
    if (vx < -1e-4) {
      const t = (ORB_RADIUS - x) / vx;
      if (t > 0 && t < minT) {
        minT = t;
        hitVertical = true;
      }
    } else if (vx > 1e-4) {
      const t = (ARENA_W - ORB_RADIUS - x) / vx;
      if (t > 0 && t < minT) {
        minT = t;
        hitVertical = true;
      }
    }
    if (vy < -1e-4) {
      const t = (ORB_RADIUS - y) / vy;
      if (t > 0 && t < minT) {
        minT = t;
        hitVertical = false;
      }
    }
    const stepT = Math.min(minT, bounce === 0 ? 520 : 180);
    x += vx * stepT;
    y += vy * stepT;
    pts.push({ x, y });
    if (minT > stepT) break;
    if (hitVertical) vx = -vx;
    else vy = -vy;
  }
  return pts;
}

export function stepPhysics(prev: GameState, dtSec: number): GameState {
  const dt = Math.min(0.033, Math.max(0.001, dtSec));
  const rng = { seed: prev.seed };
  let nextId = prev.nextId;
  let score = prev.score;
  let combo = prev.combo;
  let maxCombo = prev.maxCombo;
  let nextLaunchX = prev.nextLaunchX;
  let hitEvents = 0;
  let shatterEvents = 0;

  // Fade visual FX
  const particles: Particle[] = [];
  for (const pt of prev.particles) {
    const nl = pt.life - dt;
    if (nl > 0) {
      particles.push({ ...pt, x: pt.x + pt.vx * dt, y: pt.y + pt.vy * dt, life: nl });
    }
  }
  const arcs: LightningArc[] = prev.arcs
    .map((a) => ({ ...a, life: a.life - dt }))
    .filter((a) => a.life > 0);
  const popups: FloatingText[] = prev.popups
    .map((p) => ({ ...p, y: p.y + p.vy * dt, life: p.life - dt }))
    .filter((p) => p.life > 0);

  if (prev.phase !== 'firing') {
    return {
      ...prev,
      particles,
      arcs,
      popups,
      hitEventsThisStep: 0,
      shatterEventsThisStep: 0,
    };
  }

  // Spawn queued orbs smoothly
  let queuedOrbs = prev.queuedOrbs;
  let spawnTimer = prev.spawnTimer - dt;
  const orbs: Orb[] = prev.orbs.map((o) => ({ ...o, trail: [...o.trail] }));
  const baseSpeed = 590 * prev.stats.speedMultiplier;
  const launchInterval = 0.068 / prev.stats.speedMultiplier;

  while (queuedOrbs > 0 && spawnTimer <= 0) {
    orbs.push({
      id: nextId++,
      x: prev.launchX,
      y: LAUNCH_Y,
      vx: Math.cos(prev.aimAngle) * baseSpeed,
      vy: Math.sin(prev.aimAngle) * baseSpeed,
      wallBounces: 0,
      piercesLeft: prev.stats.pierceLevel,
      active: true,
      trail: [{ x: prev.launchX, y: LAUNCH_Y }],
    });
    queuedOrbs--;
    spawnTimer += launchInterval;
  }

  const bricks: Brick[] = prev.bricks.map((b) => ({ ...b }));
  const stats = { ...prev.stats };

  const damageBrick = (brick: Brick, rawDmg: number, isCrit: boolean) => {
    brick.hp -= rawDmg;
    score += rawDmg * 10 * (1 + Math.min(10, Math.floor(combo / 4)));
    hitEvents++;
    popups.push({
      x: brick.x + brick.w / 2 + (nextRand(rng) - 0.5) * 16,
      y: brick.y + 8,
      vy: -36,
      text: isCrit ? `${rawDmg}!` : `${rawDmg}`,
      color: isCrit ? '#FACC15' : '#F8FAFC',
      life: 0.45,
    });

    if (brick.hp <= 0) {
      shatterEvents++;
      score += 50;
      if (brick.kind === 'bonus-orb') {
        stats.orbCount += 1;
        popups.push({
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          vy: -42,
          text: '+1 ORB!',
          color: '#FACC15',
          life: 0.75,
        });
      }
      for (let k = 0; k < 7; k++) {
        const ang = nextRand(rng) * Math.PI * 2;
        const spd = 70 + nextRand(rng) * 140;
        particles.push({
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.38,
          maxLife: 0.38,
          color: brick.color,
          size: 3 + nextRand(rng) * 3,
        });
      }
      // Bomb or Blast Nova splash
      const splashDmg =
        (brick.kind === 'bomb' ? Math.max(2, stats.baseDamage * 2) : 0) +
        stats.blastNovaLevel * 2;
      if (splashDmg > 0) {
        const cx = brick.x + brick.w / 2;
        const cy = brick.y + brick.h / 2;
        for (const nb of bricks) {
          if (nb.id === brick.id || nb.hp <= 0) continue;
          const dist = Math.hypot(nb.x + nb.w / 2 - cx, nb.y + nb.h / 2 - cy);
          if (dist < BLOCK_W * 1.6) {
            nb.hp -= splashDmg;
            arcs.push({ x1: cx, y1: cy, x2: nb.x + nb.w / 2, y2: nb.y + nb.h / 2, life: 0.16 });
          }
        }
      }
    }
  };

  // Sub-stepped physics avoids tunneling at high speeds
  const subSteps = 3;
  const subDt = dt / subSteps;

  for (const orb of orbs) {
    if (!orb.active) continue;
    for (let s = 0; s < subSteps; s++) {
      if (!orb.active) break;
      orb.x += orb.vx * subDt;
      orb.y += orb.vy * subDt;

      // Wall collisions
      if (orb.x - ORB_RADIUS < 0) {
        orb.x = ORB_RADIUS;
        orb.vx = Math.abs(orb.vx);
        orb.wallBounces++;
      } else if (orb.x + ORB_RADIUS > ARENA_W) {
        orb.x = ARENA_W - ORB_RADIUS;
        orb.vx = -Math.abs(orb.vx);
        orb.wallBounces++;
      }
      if (orb.y - ORB_RADIUS < 0) {
        orb.y = ORB_RADIUS;
        orb.vy = Math.abs(orb.vy);
        orb.wallBounces++;
      }

      // Floor catch
      if (orb.y + ORB_RADIUS >= LAUNCH_Y + 6 && orb.vy > 0) {
        orb.active = false;
        if (nextLaunchX === null) {
          nextLaunchX = Math.max(28, Math.min(ARENA_W - 28, orb.x));
        }
        break;
      }

      // Brick AABB collision
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        const closestX = Math.max(b.x, Math.min(orb.x, b.x + b.w));
        const closestY = Math.max(b.y, Math.min(orb.y, b.y + b.h));
        const dx = orb.x - closestX;
        const dy = orb.y - closestY;
        if (dx * dx + dy * dy <= ORB_RADIUS * ORB_RADIUS) {
          combo++;
          if (combo > maxCombo) maxCombo = combo;

          const ricochetBonus =
            orb.wallBounces >= 3 ? stats.ricochetAmpLevel : 0;
          const isCrit = nextRand(rng) < stats.critChance;
          const dmg = (stats.baseDamage + ricochetBonus) * (isCrit ? 2 : 1);
          damageBrick(b, dmg, isCrit);

          // Chain lightning arc
          if (stats.chainArcLevel > 0) {
            const cx = b.x + b.w / 2;
            const cy = b.y + b.h / 2;
            const target = bricks.find(
              (other) =>
                other.id !== b.id &&
                other.hp > 0 &&
                Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy) <
                  BLOCK_W * 1.8
            );
            if (target) {
              const arcDmg = Math.max(1, Math.round(dmg * 0.5 * stats.chainArcLevel));
              damageBrick(target, arcDmg, false);
              arcs.push({
                x1: cx,
                y1: cy,
                x2: target.x + target.w / 2,
                y2: target.y + target.h / 2,
                life: 0.14,
              });
            }
          }

          if (orb.piercesLeft > 0) {
            orb.piercesLeft--;
          } else {
            const overlapLeft = orb.x + ORB_RADIUS - b.x;
            const overlapRight = b.x + b.w - (orb.x - ORB_RADIUS);
            const overlapTop = orb.y + ORB_RADIUS - b.y;
            const overlapBottom = b.y + b.h - (orb.y - ORB_RADIUS);
            const minX = Math.min(overlapLeft, overlapRight);
            const minY = Math.min(overlapTop, overlapBottom);
            if (minX < minY) {
              orb.vx = -orb.vx;
              orb.x += overlapLeft < overlapRight ? -minX - 0.5 : minX + 0.5;
            } else {
              orb.vy = -orb.vy;
              orb.y += overlapTop < overlapBottom ? -minY - 0.5 : minY + 0.5;
            }
            // Prevent nearly horizontal infinite loops
            if (Math.abs(orb.vy) < 45) {
              orb.vy = orb.vy >= 0 ? 45 : -45;
            }
          }
          break;
        }
      }
    }

    if (orb.active) {
      orb.trail.push({ x: orb.x, y: orb.y });
      if (orb.trail.length > 7) orb.trail.shift();
    }
  }

  const remainingBricks = bricks.filter((b) => b.hp > 0);
  const anyActive = queuedOrbs > 0 || orbs.some((o) => o.active);

  const nextState: GameState = {
    ...prev,
    score,
    combo,
    maxCombo,
    nextLaunchX,
    queuedOrbs,
    spawnTimer,
    orbs,
    bricks: remainingBricks,
    particles,
    arcs,
    popups,
    stats,
    nextId,
    seed: rng.seed,
    hitEventsThisStep: hitEvents,
    shatterEventsThisStep: shatterEvents,
  };

  if (!anyActive) {
    return finishTurn({
      ...nextState,
      launchX: nextLaunchX ?? prev.launchX,
      nextLaunchX: null,
      orbs: [],
    });
  }

  return nextState;
}
