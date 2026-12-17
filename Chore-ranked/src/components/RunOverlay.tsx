import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { api, type Run } from '../api';
import { useApp } from '../App';
import { TaskIcon } from './TaskIcon';
import { Button } from './ui';
import { formatDuration } from '../format';

export function RunOverlay({ run }: { run: Run }) {
  const { refresh, showResult, toast } = useApp();
  const start = new Date(run.startedAt).getTime();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // Scherm aan laten tijdens de stopwatch, waar de browser dat ondersteunt.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  const elapsed = Math.max(0, (now - start) / 1000);
  const par = run.task.parSeconds ?? 0;
  const ratio = par ? Math.min(1, elapsed / par) : 0;
  const over = par > 0 && elapsed > par;
  const bonusZone = par > 0 && elapsed <= par / 2;

  async function finish() {
    setBusy(true);
    try {
      const r = await api.finishRun();
      await refresh();
      showResult(r);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    await api.cancelRun();
    await refresh();
  }

  const R = 140;
  const C = 2 * Math.PI * R;

  return (
    <motion.div
      className="fixed inset-0 z-30 bg-ink flex flex-col items-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Stopwatch: ${run.task.name}`}
    >
      <div className="w-full max-w-md flex items-center gap-3">
        <div className="size-11 rounded-xl bg-tier/15 text-tier grid place-items-center">
          <TaskIcon name={run.task.icon} size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold truncate">{run.task.name}</h2>
          <p className="text-sm text-muted">
            Richttijd {formatDuration(par)}
            {run.best != null && <> en jouw record {formatDuration(run.best)}</>}
          </p>
        </div>
        {confirmCancel ? (
          <div className="flex items-center gap-1">
            <Button variant="danger" className="h-9 px-3 text-sm" onClick={cancel}>Stoppen zonder punten</Button>
            <button onClick={() => setConfirmCancel(false)} className="p-2 rounded-lg text-muted hover:text-text" aria-label="Doorgaan">
              <X size={18} />
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmCancel(true)} className="p-2 rounded-lg text-muted hover:text-text" aria-label="Stopwatch stoppen">
            <X size={22} />
          </button>
        )}
      </div>

      <div className="flex-1 grid place-items-center w-full">
        <div className="relative w-full max-w-[320px] aspect-square">
          <svg viewBox="0 0 320 320" className="w-full h-full -rotate-90" aria-hidden>
            <circle cx="160" cy="160" r={R} fill="none" stroke="var(--color-panel)" strokeWidth="14" />
            <circle
              cx="160"
              cy="160"
              r={R}
              fill="none"
              stroke={over ? 'var(--color-bad)' : 'var(--color-tier)'}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - ratio)}
              style={{ transition: 'stroke-dashoffset 250ms linear' }}
            />
            {run.best != null && par > 0 && run.best < par && (
              <circle
                cx={160 + R * Math.cos((run.best / par) * 2 * Math.PI)}
                cy={160 + R * Math.sin((run.best / par) * 2 * Math.PI)}
                r="9"
                fill="var(--color-goud)"
                stroke="var(--color-ink)"
                strokeWidth="3"
              />
            )}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="num font-extrabold text-[clamp(3.5rem,17vw,5.5rem)] leading-none" aria-live="off">
                {formatDuration(elapsed)}
              </div>
              <p className={`mt-3 text-sm ${over ? 'text-bad' : bonusZone ? 'text-good' : 'text-muted'}`}>
                {over ? 'Over de richttijd, geen snelheidsbonus' : bonusZone ? 'Volle snelheidsbonus' : 'Snelheidsbonus loopt af'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <Button onClick={finish} disabled={busy} className="w-full max-w-md h-16 text-xl rounded-2xl">
        <Check size={24} /> Klaar
      </Button>
    </motion.div>
  );
}
