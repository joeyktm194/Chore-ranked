import { useEffect, useState } from 'react';
import { Check, Flame, Play, Shuffle, Timer } from 'lucide-react';
import { motion } from 'motion/react';
import { api, type Leaderboard } from '../api';
import { useApp } from '../App';
import { RankCrest } from '../components/RankCrest';
import { TaskIcon } from '../components/TaskIcon';
import { Button, ProgressBar, Stat } from '../components/ui';
import { formatPar, nextNotification } from '../format';

export function Home() {
  const { me, doTask, refresh, go, toast } = useApp();
  const { stats, assignment } = me;
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.leaderboard().then(setBoard).catch(() => {});
  }, [stats.points]);

  async function newAssignment() {
    setBusy(true);
    try {
      await api.newAssignment();
      await refresh();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function skip() {
    if (!assignment) return;
    await api.skipAssignment(assignment.id);
    await refresh();
  }

  const weekMax = Math.max(1, ...(board?.players.map((p) => p.weekPoints) ?? [1]));

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr] lg:items-start">
      {/* Rank */}
      <section className="rounded-3xl bg-panel p-5 sm:p-6 relative overflow-hidden">
        <div
          className="absolute -right-24 -top-24 size-72 rounded-full opacity-[0.12] blur-2xl pointer-events-none"
          style={{ background: stats.rank.color }}
          aria-hidden
        />
        <p className="text-muted">Hoi {me.name}</p>
        <div className="flex items-center gap-5 mt-3">
          <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 14 }}>
            <RankCrest rank={stats.rank} size={104} />
          </motion.div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold leading-none text-tier">{stats.rank.label}</h1>
            <p className="num text-lg mt-2">{stats.points} punten</p>
          </div>
        </div>
        <ProgressBar value={stats.rank.progress} className="mt-5" />
        <p className="text-sm text-muted mt-2">
          {stats.rank.nextLabel ? (
            <>
              Nog <span className="text-text num">{stats.rank.toNext}</span> punten tot {stats.rank.nextLabel}
            </>
          ) : (
            'Hoogste rank bereikt. Blijf scoren voor de ranglijst.'
          )}
        </p>
        <div className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-line">
          <Stat label="Taken gedaan" value={stats.done} />
          <Stat label="Deze week" value={stats.weekPoints} />
          <Stat
            label="Dagen op rij"
            value={
              <span className="inline-flex items-center gap-1">
                {stats.streak}
                {stats.streak >= 3 && <Flame size={20} className="text-goud" aria-label="Op dreef" />}
              </span>
            }
          />
        </div>
      </section>

      <div className="grid gap-5">
        {/* Opdracht */}
        <section className="rounded-3xl bg-panel p-5 sm:p-6 border border-tier/40">
          {assignment ? (
            <>
              <p className="text-sm text-muted">{assignment.source === 'melding' ? 'Je opdracht van nu' : 'Je gekozen opdracht'}</p>
              <div className="flex items-start gap-4 mt-3">
                <div className="size-14 shrink-0 rounded-2xl bg-tier/15 text-tier grid place-items-center">
                  <TaskIcon name={assignment.task.icon} size={28} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold leading-tight">{assignment.task.name}</h2>
                  <div className="flex flex-wrap gap-2 mt-2 text-sm">
                    <span className="rounded-full bg-raised px-2.5 py-0.5">
                      <span className="num">{assignment.task.points}</span> punten <span className="text-good">+5 bonus</span>
                    </span>
                    {assignment.task.timed && (
                      <span className="rounded-full bg-raised px-2.5 py-0.5 inline-flex items-center gap-1">
                        <Timer size={14} /> richttijd {formatPar(assignment.task.parSeconds)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 mt-5">
                <Button className="flex-1" onClick={() => doTask(assignment.task, assignment.id)}>
                  {assignment.task.timed ? <><Play size={18} /> Start stopwatch</> : <><Check size={18} /> Gedaan</>}
                </Button>
                <Button variant="secondary" onClick={skip}>Overslaan</Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold">Geen opdracht open</h2>
              <p className="text-muted mt-1">
                {(() => {
                  const next = me.notifications.enabled && nextNotification(me.notifications.days, me.notifications.times);
                  return next
                    ? `Je volgende opdracht komt ${next}. Wil je niet wachten? Pak er nu een.`
                    : 'Laat de app een taak voor je kiezen, of kies er zelf een.';
                })()}
              </p>
              <div className="flex gap-2 mt-4">
                <Button className="flex-1" onClick={newAssignment} disabled={busy}>
                  <Shuffle size={18} /> Geef me een taak
                </Button>
                <Button variant="secondary" onClick={() => go('taken')}>Zelf kiezen</Button>
              </div>
            </>
          )}
        </section>

        {/* Week-duel */}
        {board && board.players.length > 1 && (
          <section className="rounded-3xl bg-panel p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold">Deze week</h2>
              <button className="text-sm text-muted hover:text-text" onClick={() => go('ranglijst')}>Hele ranglijst</button>
            </div>
            <ul className="grid gap-3 mt-4">
              {[...board.players]
                .sort((a, b) => b.weekPoints - a.weekPoints)
                .map((p) => (
                  <li key={p.id} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3">
                    <span className={`truncate ${p.id === me.id ? 'font-semibold' : 'text-muted'}`}>{p.name}</span>
                    <div className="h-3 rounded-full bg-ink/70 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: p.rank.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(p.weekPoints / weekMax) * 100}%` }}
                        transition={{ type: 'spring', damping: 30, stiffness: 100 }}
                      />
                    </div>
                    <span className="num w-10 text-right">{p.weekPoints}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
