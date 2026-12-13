import type { ReactNode } from 'react';
import { Zap } from 'lucide-react';

export type NavKey = 'home' | 'upgrades' | 'about' | 'privacy';

const NAV_LINKS: Array<{ key: NavKey; label: string; href: string }> = [
  { key: 'home', label: 'Play Arcade', href: '/' },
  { key: 'upgrades', label: 'Upgrade Codex', href: '/upgrades/' },
];

export function SiteNavbar({ active }: { active: NavKey }) {
  return (
    <header className="sm:sticky sm:top-0 z-30 border-b border-slate-800 bg-[#090D16]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:py-3 sm:px-6">
        <a href="/" className="flex items-center gap-2.5 text-slate-50 no-underline">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 shadow-xs">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <span className="text-lg font-extrabold tracking-tight">Neon Ricochet</span>
            <span className="hidden text-xs text-slate-400 sm:block">
              Roguelike Arcade Brick Breaker
            </span>
          </div>
        </a>

        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {NAV_LINKS.map((item) => {
            const isActive = active === item.key;
            return (
              <a
                key={item.key}
                href={item.href}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors ${
                  isActive
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-800 bg-[#060910]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-400 sm:px-6">
        <div>
          <strong className="text-slate-200">Neon Ricochet</strong> — 100% browser Canvas + Web Audio arcade roguelike.
        </div>
        <div className="flex flex-wrap gap-4 font-medium">
          <a href="/upgrades/" className="hover:text-cyan-300">Upgrade Codex</a>
          <a href="/about/" className="hover:text-cyan-300">About</a>
          <a href="/privacy/" className="hover:text-cyan-300">Privacy</a>
        </div>
      </div>
    </footer>
  );
}

export function StaticPageShell({
  active,
  eyebrow,
  title,
  description,
  children,
}: {
  active: NavKey;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar active={active} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="border-b border-slate-800 pb-6">
          <div className="text-xs font-bold tracking-wider text-cyan-400 uppercase">{eyebrow}</div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-base text-slate-400">{description}</p>
        </div>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
