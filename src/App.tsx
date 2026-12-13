import {
  HomePage,
  RicochetAboutPage,
  RicochetPrivacyPage,
  UpgradeCodexPage,
} from './components/PageSections';
import { StaticPageShell } from './components/SiteChrome';

export type RicochetRoute = 'home' | 'upgrades' | 'about' | 'privacy' | 'not-found';

export function detectRoute(): RicochetRoute {
  if (typeof window === 'undefined') return 'home';
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/') return 'home';
  if (p === '/upgrades') return 'upgrades';
  if (p === '/about') return 'about';
  if (p === '/privacy') return 'privacy';
  return 'not-found';
}

export function App({ initialRoute }: { initialRoute?: RicochetRoute }) {
  const route = initialRoute ?? detectRoute();
  if (route === 'upgrades') return <UpgradeCodexPage />;
  if (route === 'about') return <RicochetAboutPage />;
  if (route === 'privacy') return <RicochetPrivacyPage />;
  if (route === 'not-found') {
    return (
      <StaticPageShell
        active="home"
        eyebrow="404"
        title="Arena Sector Not Found"
        description="This Neon Ricochet URL does not exist. Jump back to the main arcade arena."
      >
        <a
          href="/"
          className="inline-flex items-center rounded-lg bg-cyan-400 px-4 py-2 text-sm font-extrabold text-slate-950 no-underline hover:bg-cyan-300"
        >
          Return to Arcade →
        </a>
      </StaticPageShell>
    );
  }
  return <HomePage />;
}

export default App;
