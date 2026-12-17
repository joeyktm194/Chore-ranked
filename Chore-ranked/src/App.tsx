import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ListChecks, House, Trophy, UserRound, Settings as SettingsIcon } from 'lucide-react';
import { api, ApiError, IS_DEMO, type Me, type Result, type Task } from './api';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Tasks } from './pages/Tasks';
import { Ranking } from './pages/Ranking';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';
import { RunOverlay } from './components/RunOverlay';
import { ResultSheet } from './components/ResultSheet';
import { resyncPush } from './push';

export type View = 'vandaag' | 'taken' | 'ranglijst' | 'profiel' | 'instellingen';

type Ctx = {
  me: Me;
  refresh: () => Promise<void>;
  go: (v: View) => void;
  /** Start een taak: stopwatch voor getimede taken, direct afronden voor de rest. */
  doTask: (task: Task, assignmentId?: number | null) => Promise<void>;
  showResult: (r: Result) => void;
  /** Korte melding onderin beeld, bijv. bij een fout. */
  toast: (msg: string) => void;
};
const AppContext = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppContext)!;

const NAV: { view: View; label: string; icon: typeof House }[] = [
  { view: 'vandaag', label: 'Vandaag', icon: House },
  { view: 'taken', label: 'Taken', icon: ListChecks },
  { view: 'ranglijst', label: 'Ranglijst', icon: Trophy },
  { view: 'profiel', label: 'Profiel', icon: UserRound },
];

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<'loading' | 'out' | 'in' | 'offline'>('loading');
  const [view, setView] = useState<View>('vandaag');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 4000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.me();
      setMe(data);
      setStatus('in');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setMe(null);
        setStatus('out');
      } else setStatus((s) => (s === 'in' ? s : 'offline'));
    }
  }, []);

  useEffect(() => {
    refresh();
    const onFocus = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onFocus);
    const onMessage = (e: MessageEvent) => e.data?.type === 'refresh' && refresh();
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    };
  }, [refresh]);

  useEffect(() => {
    if (me) {
      document.documentElement.style.setProperty('--tier', me.stats.rank.color);
      resyncPush();
    }
  }, [me?.stats.rank.color, me?.id]);

  const doTask = useCallback(
    async (task: Task, assignmentId?: number | null) => {
      if (busy) return;
      setBusy(true);
      try {
        if (task.timed) {
          await api.startRun(task.id, assignmentId);
          await refresh();
        } else {
          const r = await api.complete(task.id, assignmentId);
          await refresh();
          setResult(r);
        }
      } catch (e) {
        toast((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [busy, refresh, toast]
  );

  if (status === 'loading') return <div className="min-h-dvh" />;
  if (status === 'offline')
    return (
      <div className="min-h-dvh grid place-items-center p-6 text-center">
        <div>
          <h1 className="text-2xl font-bold">Server niet bereikbaar</h1>
          <p className="text-muted mt-2">Staat je pc thuis aan en draait de app? Controleer ook of Tailscale verbonden is.</p>
          <button className="mt-4 underline" onClick={refresh}>Opnieuw proberen</button>
        </div>
      </div>
    );
  if (status === 'out' || !me) return <Login onDone={refresh} />;

  const ctx: Ctx = { me, refresh, go: setView, doTask, showResult: setResult, toast };
  const Page = { vandaag: Home, taken: Tasks, ranglijst: Ranking, profiel: Profile, instellingen: Settings }[view];

  return (
    <AppContext.Provider value={ctx}>
      <div className="min-h-dvh pb-24 sm:pb-10">
        <header className="sticky top-0 z-20 bg-ink/90 backdrop-blur border-b border-line/60 pt-[env(safe-area-inset-top)]">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center gap-6">
            <button onClick={() => setView('vandaag')} className="font-display font-extrabold text-lg tracking-tight">
              Chore <span className="text-tier">Ranked</span>
            </button>
            <nav className="hidden sm:flex gap-1" aria-label="Hoofdmenu">
              {NAV.map((n) => (
                <button
                  key={n.view}
                  onClick={() => setView(n.view)}
                  aria-current={view === n.view ? 'page' : undefined}
                  className={`px-3 h-9 rounded-lg text-[15px] ${view === n.view ? 'bg-raised text-text' : 'text-muted hover:text-text'}`}
                >
                  {n.label}
                </button>
              ))}
            </nav>
            <button
              onClick={() => setView('instellingen')}
              aria-label="Instellingen"
              aria-current={view === 'instellingen' ? 'page' : undefined}
              className={`ml-auto p-2 rounded-lg ${view === 'instellingen' ? 'text-text bg-raised' : 'text-muted hover:text-text'}`}
            >
              <SettingsIcon size={20} />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-5">
          {IS_DEMO && (
            <p className="text-sm text-muted mb-4">
              Demo: je voortgang blijft alleen in deze browser en Sam is een voorbeeldtegenstander.
            </p>
          )}
          <Page />
        </main>

        <nav
          className="sm:hidden fixed bottom-0 inset-x-0 z-20 bg-panel/95 backdrop-blur border-t border-line pb-[env(safe-area-inset-bottom)]"
          aria-label="Hoofdmenu"
        >
          <div className="grid grid-cols-4">
            {NAV.map((n) => {
              const active = view === n.view;
              return (
                <button
                  key={n.view}
                  onClick={() => setView(n.view)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${active ? 'text-tier' : 'text-muted'}`}
                >
                  <n.icon size={22} strokeWidth={active ? 2.25 : 1.75} />
                  {n.label}
                </button>
              );
            })}
          </div>
        </nav>

        {me.run && <RunOverlay run={me.run} />}
        <ResultSheet result={result} onClose={() => setResult(null)} />
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              role="status"
              className="fixed z-50 inset-x-4 bottom-24 sm:bottom-6 mx-auto max-w-sm rounded-2xl bg-raised border border-line px-4 py-3 text-[15px] shadow-lg"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}
