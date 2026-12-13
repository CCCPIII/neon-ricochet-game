import { useEffect, useRef, useState } from 'react';
import {
  FastForward,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
  CornerDownLeft,
} from 'lucide-react';
import {
  ARENA_H,
  ARENA_W,
  DANGER_Y,
  LAUNCH_Y,
  ORB_RADIUS,
  applyUpgrade,
  clampAimAngle,
  computeAimPreview,
  createInitialState,
  launchVolley,
  recallOrbs,
  stepPhysics,
  type GameState,
} from '../lib/gameEngine';
import { UPGRADE_CATALOG, type UpgradeId } from '../lib/upgrades';
import { playHitChime, playShatterPop, playUpgradeFanfare } from '../lib/synthAudio';
import { loadArcadeBest, updateArcadeBest, type ArcadeBest } from '../lib/storage';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function renderArena(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  elapsedSec: number
) {
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);

  // Dark synth backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  bg.addColorStop(0, '#050812');
  bg.addColorStop(1, '#0B1224');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  // Subtle synth grid
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 48; gx < ARENA_W; gx += 48) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, ARENA_H);
  }
  for (let gy = 48; gy < ARENA_H; gy += 48) {
    ctx.moveTo(0, gy);
    ctx.lineTo(ARENA_W, gy);
  }
  ctx.stroke();

  // Danger floor threshold line
  const pulse = 0.45 + 0.35 * Math.sin(elapsedSec * 4.5);
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, DANGER_Y);
  ctx.lineTo(ARENA_W - 10, DANGER_Y);
  ctx.stroke();
  ctx.restore();

  // Aim trajectory guide during aiming phase
  if (state.phase === 'aiming') {
    const pts = computeAimPreview(state.launchX, LAUNCH_Y, state.aimAngle);
    if (pts.length >= 2) {
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Target bounce node
      const last = pts[pts.length - 1];
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Bricks
  for (const brick of state.bricks) {
    if (brick.kind === 'bonus-orb') {
      const cx = brick.x + brick.w / 2;
      const cy = brick.y + brick.h / 2;
      const pulseR = 13 + Math.sin(elapsedSec * 6 + brick.id) * 1.8;

      ctx.save();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#34D399';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR - 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ECFDF5';
      ctx.font = '800 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+1 ORB', cx, cy);
      ctx.restore();
      continue;
    }

    const ratio = Math.max(0.18, Math.min(1, brick.hp / Math.max(1, brick.maxHp)));
    ctx.save();
    roundRectPath(ctx, brick.x, brick.y, brick.w, brick.h, 6);
    ctx.fillStyle = brick.kind === 'bomb' ? 'rgba(251, 146, 60, 0.24)' : 'rgba(15, 23, 42, 0.88)';
    ctx.fill();

    ctx.shadowColor = brick.color;
    ctx.shadowBlur = brick.kind === 'bomb' ? 14 : 9;
    ctx.strokeStyle = brick.color;
    ctx.lineWidth = brick.kind === 'armored' ? 2.6 : 1.8;
    ctx.stroke();

    if (brick.kind === 'armored') {
      roundRectPath(ctx, brick.x + 3.5, brick.y + 3.5, brick.w - 7, brick.h - 7, 4);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle HP fill bar along bottom inside brick
    ctx.shadowBlur = 0;
    ctx.fillStyle = brick.color;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(brick.x + 3, brick.y + brick.h - 5, (brick.w - 6) * ratio, 2.5);
    ctx.globalAlpha = 1;

    // HP number
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = brick.kind === 'bomb' ? `✸ ${brick.hp}` : String(brick.hp);
    ctx.fillText(label, brick.x + brick.w / 2, brick.y + brick.h / 2 - 1);
    ctx.restore();
  }

  // Lightning arcs
  for (const arc of state.arcs) {
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${Math.min(1, arc.life * 4).toFixed(2)})`;
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.2;
    const mx = (arc.x1 + arc.x2) / 2 + Math.sin(arc.x1 + arc.life * 60) * 10;
    const my = (arc.y1 + arc.y2) / 2 + Math.cos(arc.y1 + arc.life * 60) * 10;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Orbs & trails
  for (const orb of state.orbs) {
    if (!orb.active) continue;
    for (let i = 0; i < orb.trail.length; i++) {
      const t = orb.trail[i];
      const frac = (i + 1) / (orb.trail.length + 1);
      ctx.save();
      ctx.globalAlpha = frac * 0.42;
      ctx.fillStyle = orb.wallBounces >= 3 && state.stats.ricochetAmpLevel > 0 ? '#34D399' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(t.x, t.y, ORB_RADIUS * frac * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    const isAmped = orb.wallBounces >= 3 && state.stats.ricochetAmpLevel > 0;
    ctx.shadowColor = isAmped ? '#34D399' : '#22D3EE';
    ctx.shadowBlur = 12;
    ctx.fillStyle = isAmped ? '#A7F3D0' : '#E0F2FE';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, ORB_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Launch cannon pad
  ctx.save();
  ctx.shadowColor = '#22D3EE';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.arc(state.launchX, LAUNCH_Y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(state.launchX, LAUNCH_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (state.nextLaunchX !== null && state.phase === 'firing') {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(state.nextLaunchX, LAUNCH_Y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Damage popups
  for (const pop of state.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 2));
    ctx.fillStyle = pop.color;
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

export function ArcadeGame() {
  const [initialSeed] = useState(20261213);
  const stateRef = useRef<GameState>(createInitialState(initialSeed));
  const [hud, setHud] = useState<GameState>(() => stateRef.current);
  const [best, setBest] = useState<ArcadeBest>({ bestScore: 0, bestWave: 0, maxCombo: 0 });
  const [speed2x, setSpeed2x] = useState(false);
  const [muted, setMuted] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const speedRef = useRef(speed2x);
  const mutedRef = useRef(muted);

  useEffect(() => {
    speedRef.current = speed2x;
  }, [speed2x]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    setBest(loadArcadeBest());
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const prevPhase = stateRef.current.phase;
      if (stateRef.current.phase === 'firing') {
        const subSteps = speedRef.current ? 2 : 1;
        const stepDt = rawDt;
        for (let i = 0; i < subSteps; i++) {
          if (stateRef.current.phase !== 'firing') break;
          const next = stepPhysics(stateRef.current, stepDt);
          stateRef.current = next;
          if (next.hitEventsThisStep > 0) {
            playHitChime(next.combo, mutedRef.current);
          }
          if (next.shatterEventsThisStep > 0) {
            playShatterPop(mutedRef.current);
          }
        }
      } else if (
        stateRef.current.particles.length > 0 ||
        stateRef.current.arcs.length > 0 ||
        stateRef.current.popups.length > 0
      ) {
        stateRef.current = stepPhysics(stateRef.current, rawDt);
      }

      const current = stateRef.current;
      if (current.phase !== prevPhase) {
        if (current.phase === 'upgrade') {
          playUpgradeFanfare(mutedRef.current);
        }
        if (current.phase === 'gameover' || current.phase === 'aiming' || current.phase === 'upgrade') {
          setBest(updateArcadeBest(current.score, current.wave, current.maxCombo));
        }
        setHud({ ...current });
      } else if (current.phase === 'firing') {
        hudTick = (hudTick + 1) % 4;
        if (hudTick === 0) setHud({ ...current });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderArena(ctx, current, now / 1000);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toArenaCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: ARENA_W / 2, y: ARENA_H / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H,
    };
  };

  const updateAimFromClient = (clientX: number, clientY: number) => {
    const cur = stateRef.current;
    if (cur.phase !== 'aiming') return;
    const { x, y } = toArenaCoords(clientX, clientY);
    const angle = clampAimAngle(x - cur.launchX, y - LAUNCH_Y);
    stateRef.current = { ...cur, aimAngle: angle };
    setHud(stateRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'aiming') return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events in headless environments
    }
    updateAimFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'aiming') return;
    if (draggingRef.current || e.pointerType === 'mouse') {
      updateAimFromClient(e.clientX, e.clientY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (stateRef.current.phase !== 'aiming') return;
    const { x, y } = toArenaCoords(e.clientX, e.clientY);
    const angle = clampAimAngle(x - stateRef.current.launchX, y - LAUNCH_Y);
    stateRef.current = launchVolley(stateRef.current, angle);
    setHud({ ...stateRef.current });
  };

  const handleFireButton = () => {
    if (stateRef.current.phase !== 'aiming') return;
    stateRef.current = launchVolley(stateRef.current, stateRef.current.aimAngle);
    setHud({ ...stateRef.current });
  };

  const handlePickUpgrade = (id: UpgradeId) => {
    stateRef.current = applyUpgrade(stateRef.current, id);
    playHitChime(3, mutedRef.current);
    setHud({ ...stateRef.current });
  };

  const handleRecall = () => {
    if (stateRef.current.phase !== 'firing') return;
    stateRef.current = recallOrbs(stateRef.current);
    setHud({ ...stateRef.current });
  };

  const handleRestart = () => {
    const freshSeed = (Date.now() ^ 0x5f3759df) >>> 0;
    stateRef.current = createInitialState(freshSeed);
    setCopiedCard(false);
    setHud({ ...stateRef.current });
  };

  const handleCopyScoreCard = async () => {
    const ownedSummary = UPGRADE_CATALOG.filter((u) => (hud.ownedUpgrades[u.id] || 0) > 0)
      .map((u) => `${u.name}×${hud.ownedUpgrades[u.id]}`)
      .join(', ');
    const text = [
      `⚡ Neon Ricochet — Wave ${hud.wave} | Score ${hud.score}`,
      `Orbs: ${hud.stats.orbCount} | Base DMG: ${hud.stats.baseDamage} | Max Combo: ${hud.maxCombo}×`,
      ownedSummary ? `Build: ${ownedSummary}` : 'Build: Base Core',
      `Play free in browser: https://neon-ricochet-game.pages.dev`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2200);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const ownedList = UPGRADE_CATALOG.filter((u) => (hud.ownedUpgrades[u.id] || 0) > 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,500px)_1fr] lg:items-start">
        {/* Left: Arcade Cabinet */}
        <section aria-label="Neon Ricochet Arena" className="mx-auto w-full max-w-[490px]">
          {/* HUD Bar */}
          <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl border border-slate-800 bg-[#0D1323] p-2.5 text-center">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Wave</div>
              <div className="text-lg font-extrabold text-white tabular-nums" data-testid="hud-wave">
                {hud.wave}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Score</div>
              <div className="text-lg font-extrabold text-cyan-300 tabular-nums" data-testid="hud-score">
                {hud.score}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Orbs</div>
              <div className="text-lg font-extrabold text-emerald-300 tabular-nums" data-testid="hud-orbs">
                {hud.stats.orbCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Best</div>
              <div className="text-lg font-extrabold text-amber-300 tabular-nums" data-testid="hud-best">
                {Math.max(best.bestScore, hud.score)}
              </div>
            </div>
          </div>

          {/* Interactive Canvas Container */}
          <div className="relative overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#050812] shadow-[0_0_40px_rgba(34,211,238,0.12)]">
            <canvas
              ref={canvasRef}
              width={ARENA_W}
              height={ARENA_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="block w-full aspect-[3/4] cursor-crosshair select-none"
              aria-label="Neon Ricochet playfield canvas. Click or drag upward to aim and release to fire orbs."
            />

            {/* Wave Upgrade Draft Overlay */}
            {hud.phase === 'upgrade' && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Choose an arcade upgrade"
                className="absolute inset-0 z-20 flex flex-col justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
              >
                <div className="text-center">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-300 uppercase">
                    <Sparkles className="h-3.5 w-3.5" />
                    Wave {hud.wave} Cleared — Pick 1 Upgrade
                  </div>
                </div>
                <div className="mt-4 space-y-2.5">
                  {hud.upgradeChoices.map((u) => {
                    const stacks = hud.ownedUpgrades[u.id] || 0;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handlePickUpgrade(u.id)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900/95 p-3.5 text-left transition hover:border-cyan-400 hover:bg-slate-800/95 cursor-pointer"
                        style={{ borderLeftWidth: '4px', borderLeftColor: u.accent }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-white">{u.name}</span>
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 tabular-nums">
                            {stacks}/{u.maxStacks}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">{u.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Game Over Overlay */}
            {hud.phase === 'gameover' && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Game Over"
                className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 p-5 text-center backdrop-blur-sm"
              >
                <div className="text-xs font-bold tracking-widest text-rose-400 uppercase">
                  Breach Detected
                </div>
                <h2 className="mt-1 text-3xl font-black tracking-tight text-white">Game Over</h2>
                <div className="mt-4 grid w-full max-w-xs grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Score</div>
                    <div className="text-lg font-black text-cyan-300 tabular-nums">{hud.score}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Wave</div>
                    <div className="text-lg font-black text-white tabular-nums">{hud.wave}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Combo</div>
                    <div className="text-lg font-black text-amber-300 tabular-nums">{hud.maxCombo}×</div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyScoreCard}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    <Share2 className="h-4 w-4" />
                    {copiedCard ? 'Copied!' : 'Copy Score Card'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Arcade Action Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {hud.phase === 'aiming' ? (
                <button
                  type="button"
                  onClick={handleFireButton}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Fire Volley
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRecall}
                  disabled={hud.phase !== 'firing'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 cursor-pointer"
                >
                  <CornerDownLeft className="h-3.5 w-3.5" />
                  Recall Orbs
                </button>
              )}

              <button
                type="button"
                onClick={() => setSpeed2x((v) => !v)}
                aria-pressed={speed2x}
                className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  speed2x
                    ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <FastForward className="h-3.5 w-3.5" />
                {speed2x ? '2× Speed On' : '1× Speed'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute synth audio' : 'Mute synth audio'}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Restart run"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Right: Title, Build Status & Quick Tips */}
        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0D1323] p-5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              Instant Browser Roguelike
            </div>
            <h1 className="mt-2.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
              Neon Ricochet
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Drag or click inside the arena to bank your neon volley off side walls, shatter
              rising geometric blocks before they reach the danger line, and draft stacking upgrades
              after every cleared wave.
            </p>

            {/* Combat Stats */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="text-slate-400">Base DMG</div>
                <div className="mt-0.5 text-base font-extrabold text-white tabular-nums">
                  {hud.stats.baseDamage}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="text-slate-400">Crit 2×</div>
                <div className="mt-0.5 text-base font-extrabold text-amber-300 tabular-nums">
                  {Math.round(hud.stats.critChance * 100)}%
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="text-slate-400">Chain Arcs</div>
                <div className="mt-0.5 text-base font-extrabold text-sky-300 tabular-nums">
                  {hud.stats.chainArcLevel}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="text-slate-400">Max Combo</div>
                <div className="mt-0.5 text-base font-extrabold text-rose-300 tabular-nums">
                  {hud.maxCombo}×
                </div>
              </div>
            </div>
          </div>

          {/* Active Roguelike Build */}
          <div className="rounded-2xl border border-slate-800 bg-[#0D1323] p-5">
            <h2 className="text-sm font-extrabold tracking-wide text-slate-200 uppercase">
              Active Build ({ownedList.length} Upgrades)
            </h2>
            {ownedList.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Fire your first volley and clear Wave 1 to draft your first roguelike perk.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {ownedList.map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-100"
                    style={{ borderLeftWidth: '3px', borderLeftColor: u.accent }}
                  >
                    {u.name}
                    <span className="text-cyan-300 tabular-nums">×{hud.ownedUpgrades[u.id]}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Brick & Control Legend */}
          <div className="rounded-2xl border border-slate-800 bg-[#0D1323] p-5">
            <h2 className="text-sm font-extrabold tracking-wide text-slate-200 uppercase">
              Arena Tactical Notes
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-emerald-300">+1 ORB rings:</strong> Hit glowing green rings
                mid-flight to permanently grow your orb swarm for the rest of the run.
              </li>
              <li>
                <strong className="text-amber-300">✸ Bomb Blocks:</strong> Shattering a bomb tile
                detonates adjacent blocks for heavy AoE damage.
              </li>
              <li>
                <strong className="text-cyan-300">Shallow Bank Shots:</strong> Aim low toward the
                side walls to trap volleys bouncing behind rows for rapid multi-hits.
              </li>
            </ul>
            <div className="mt-4 pt-3 border-t border-slate-800 text-xs">
              <a href="/upgrades/" className="font-bold text-cyan-300 hover:underline">
                Browse all 8 Upgrade Codex synergies →
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
