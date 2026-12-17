import { useEffect, useState } from 'react';
import { api, type HistoryItem } from '../api';
import { useApp } from '../App';
import { RankCrest } from '../components/RankCrest';
import { TaskIcon } from '../components/TaskIcon';
import { Stat } from '../components/ui';
import { formatDuration, formatWhen } from '../format';
import { TIERS, rankFor } from '../../shared/ranks.js';

export function Profile() {
  const { me } = useApp();
  const { stats } = me;
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  useEffect(() => {
    api.history().then(setHistory);
  }, [stats.points]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-start">
      <section className="rounded-3xl bg-panel p-5 sm:p-6">
        <h1 className="text-3xl font-extrabold">{me.name}</h1>
        <div className="grid grid-cols-2 gap-5 mt-5">
          <Stat label="Totaal punten" value={stats.points} />
          <Stat label="Taken gedaan" value={stats.done} />
          <Stat label="Snelheidsbonus verdiend" value={stats.speedBonus} />
          <Stat
            label="Gemiddeld tempo"
            value={stats.tempo == null ? '–' : `${stats.tempo > 0 ? '+' : ''}${stats.tempo}%`}
            hint={stats.timedCount ? `over ${stats.timedCount} getimede taken` : undefined}
          />
        </div>

        <h2 className="text-lg font-bold mt-8 mb-3">Rankladder</h2>
        <ol className="grid gap-2">
          {TIERS.map((t) => {
            const r = rankFor(t.min);
            const reached = stats.points >= t.min;
            const current = stats.rank.tier === t.key;
            return (
              <li key={t.key} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${current ? 'bg-raised' : ''}`}>
                <div className={reached ? '' : 'opacity-35 grayscale'}>
                  <RankCrest rank={r} size={34} showPips={false} />
                </div>
                <span className="font-semibold" style={{ color: reached ? t.color : undefined }}>{t.name}</span>
                <span className="ml-auto num text-sm text-muted">vanaf {t.min}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <h2 className="text-2xl font-extrabold">Geschiedenis</h2>
        {history?.length === 0 && <p className="rounded-3xl bg-panel p-6 text-muted mt-4">Nog niets gedaan. Je eerste taak verschijnt hier.</p>}
        <ul className="rounded-3xl bg-panel divide-y divide-line mt-4 overflow-hidden">
          {history?.map((h) => (
            <li key={h.id} className="flex items-center gap-3 px-4 py-3">
              <TaskIcon name={h.icon} size={20} className="text-tier shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate">{h.name}</div>
                <div className="text-sm text-muted">
                  {formatWhen(h.finishedAt)}
                  {h.durationSeconds != null && <> in {formatDuration(h.durationSeconds)}</>}
                </div>
              </div>
              <div className="text-right">
                <div className="num font-bold">+{h.total}</div>
                {h.speedBonus > 0 && <div className="text-xs text-good">+{h.speedBonus} snelheid</div>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
