import { describe, expect, it } from 'vitest';
import {
  ARENA_W,
  LAUNCH_Y,
  applyUpgrade,
  clampAimAngle,
  computeAimPreview,
  createInitialState,
  launchVolley,
  recallOrbs,
  stepPhysics,
} from './gameEngine';

describe('Neon Ricochet physics & roguelike engine', () => {
  it('spawns Wave 1 with bricks and computes bounded aim preview', () => {
    const st = createInitialState(12345);
    expect(st.wave).toBe(1);
    expect(st.bricks.length).toBeGreaterThanOrEqual(3);
    expect(st.phase).toBe('aiming');

    const angle = clampAimAngle(80, -200);
    const preview = computeAimPreview(ARENA_W / 2, LAUNCH_Y, angle);
    expect(preview.length).toBeGreaterThanOrEqual(2);
    expect(preview[0]).toEqual({ x: ARENA_W / 2, y: LAUNCH_Y });
  });

  it('launches orbs, damages bricks cleanly, and handles recall', () => {
    let st = createInitialState(999);
    const target = st.bricks[0];
    const angle = clampAimAngle(target.x + target.w / 2 - st.launchX, target.y - LAUNCH_Y);
    st = launchVolley(st, angle);
    expect(st.phase).toBe('firing');

    let totalHits = 0;
    for (let i = 0; i < 240 && st.phase === 'firing'; i++) {
      st = stepPhysics(st, 1 / 60);
      totalHits += st.hitEventsThisStep;
    }
    expect(totalHits).toBeGreaterThan(0);
    expect(st.score).toBeGreaterThan(0);

    // If still firing, recall transitions cleanly to next wave / upgrade
    if (st.phase === 'firing') {
      st = recallOrbs(st);
    }
    expect(st.phase === 'aiming' || st.phase === 'upgrade' || st.phase === 'gameover').toBe(true);
  });

  it('applies roguelike upgrades and advances wave', () => {
    const st = createInitialState(42);
    const upgraded = applyUpgrade({ ...st, phase: 'upgrade' }, 'extra-orbs');
    expect(upgraded.stats.orbCount).toBe(6);
    expect(upgraded.ownedUpgrades['extra-orbs']).toBe(1);
    expect(upgraded.wave).toBe(2);
    expect(upgraded.phase).toBe('aiming');
  });
});
