import { SiteFooter, SiteNavbar, StaticPageShell } from './SiteChrome';
import { UPGRADE_CATALOG } from '../lib/upgrades';
import { ArcadeGame } from './ArcadeGame';

export function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar active="home" />
      <main className="flex-1">
        <ArcadeGame />

        <section className="mx-auto mt-6 max-w-5xl px-4 sm:px-6">
          <div className="grid gap-4 rounded-2xl border border-slate-800 bg-[#0D1323] p-5 sm:grid-cols-3">
            <div>
              <h2 className="text-sm font-extrabold text-white">Zero-Latency Canvas Engine</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Fixed-timestep swept collision physics run locally at 60 FPS on desktop mouse or
                mobile touchscreens with no server round-trips.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Procedural Synth Audio</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Every ricochet chime and shatter burst is synthesized cleanly via browser Web Audio
                oscillators — zero external MP3 downloads.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Draft &amp; Stack Synergies</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Combine Chain Lightning, Blast Nova, Phase Pierce, and Ricochet Amp to clear
                armored high-HP waves.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export function UpgradeCodexPage() {
  return (
    <StaticPageShell
      active="upgrades"
      eyebrow="Roguelike Codex"
      title="Upgrade Catalog & Synergies"
      description="Every cleared wave offers a draft of 3 upgrades from these 8 stacking perks. Plan your build around bounce geometry, area blasts, or crit chains."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {UPGRADE_CATALOG.map((u) => (
          <div
            key={u.id}
            className="rounded-xl border border-slate-800 bg-[#0D1323] p-4"
            style={{ borderTopWidth: '3px', borderTopColor: u.accent }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-white">{u.name}</h2>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 tabular-nums">
                Max {u.maxStacks} stacks
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{u.tagline}</p>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-slate-800 bg-[#0D1323] p-5">
        <h2 className="text-lg font-extrabold text-white">Recommended Combo Builds</h2>
        <ul className="mt-3 space-y-2 text-xs text-slate-300">
          <li>
            <strong className="text-cyan-300">Bank-Shot Tesla:</strong> Pair{' '}
            <em>Ricochet Amp</em> with <em>Chain Lightning</em> and fire shallow horizontal angles so
            balls rack up 3+ wall bounces before zapping entire rows.
          </li>
          <li>
            <strong className="text-amber-300">Chain Detonator:</strong> Stack <em>Blast Nova</em>{' '}
            + <em>Crit Surge</em> so single crit shatters trigger cascading explosions across
            armored clusters.
          </li>
          <li>
            <strong className="text-purple-300">Backline Breacher:</strong> Grab{' '}
            <em>Phase Pierce</em> + <em>Orb Swarm</em> so volleys tunnel straight behind front-row
            shields into fragile back rows.
          </li>
        </ul>
      </section>

      <div>
        <a
          href="/"
          className="inline-flex items-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-extrabold text-slate-950 no-underline hover:bg-cyan-300"
        >
          Back to Play Arena →
        </a>
      </div>
    </StaticPageShell>
  );
}

export function RicochetAboutPage() {
  return (
    <StaticPageShell
      active="about"
      eyebrow="About Neon Ricochet"
      title="Built for Instant Play in Any Browser"
      description="Neon Ricochet combines brick-breaker geometry with roguelike wave drafts in a lightweight, single-screen arcade package."
    >
      <p>
        Everything runs 100% locally in your browser using HTML5 Canvas 2D and the Web Audio API.
        There are no accounts, no energy timers, no forced video ads between waves, and no server
        dependencies once the page loads.
      </p>
      <p>
        Sub-stepped physics resolve circle-versus-AABB brick collisions cleanly even when fast-moving
        orbs stack with 2× playback speed and Hyper Volley multipliers.
      </p>
    </StaticPageShell>
  );
}

export function RicochetPrivacyPage() {
  return (
    <StaticPageShell
      active="privacy"
      eyebrow="Privacy Policy"
      title="Zero Tracking. Local High Scores Only."
      description="Neon Ricochet operates purely client-side on your device."
    >
      <p>
        We do not collect, transmit, or store personal information, IP addresses, or gameplay logs
        on external servers.
      </p>
      <p>
        Your personal best score, highest wave reached, and peak combo are saved strictly inside
        your own browser&apos;s <code>localStorage</code> under the{' '}
        <code>neon_ricochet_best_v1</code> key. Clearing site data resets those local records.
      </p>
    </StaticPageShell>
  );
}
