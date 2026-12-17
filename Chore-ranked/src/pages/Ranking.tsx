import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { api, type Leaderboard } from '../api';
import { useApp } from '../App';
import { RankCrest } from '../components/RankCrest';
import { TaskIcon } from '../components/TaskIcon';
import { formatDuration } from '../format';

function tempoText(t: number | null) {
  if (t == null) return '–';
  if (t === 0) return 'op richttijd';
  return t > 0 ? `${t}% sneller` : `${-t}% trager`;
}

export function Ranking() {
  const { me } = useApp();
  const [board, setBoard] = useState<Leaderboard | null>(null);
  useEffect(() => {
    api.leaderboard().then(setBoard);
  }, [me.stats.points]);

  if (!board) return null;

  return (
    <div className="grid gap-8">
      <section>
        <h1 className="text-3xl font-extrabold">Ranglijst</h1>
        <p className="text-muted mt-1">Op totaal punten. Tempo is hoeveel sneller je gemiddeld bent dan de richttijd.</p>
        <ol className="grid gap-3 mt-4">
          {board.players.map((p, i) => (
            <li
              key={p.id}
              className={`rounded-3xl bg-panel p-4 sm:p-5 flex items-center gap-4 ${p.id === me.id ? 'ring-1 ring-tier/50' : ''}`}
            >
              <span className="num text-2xl font-extrabold text-muted w-6 text-center">{i + 1}</span>
              <RankCrest rank={p.rank} size={56} />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold truncate">
                  {p.name}
                  {p.id === me.id && <span className="text-muted font-normal text-base"> (jij)</span>}
                </h2>
                <p className="font-semibold" style={{ color: p.rank.color }}>{p.rank.label}</p>
              </div>
              <dl className="hidden sm:grid grid-cols-4 gap-6 text-right">
                <Cell label="Punten" value={p.points} />
                <Cell label="Taken" value={p.done} />
                <Cell label="Deze week" value={p.weekPoints} />
                <Cell label="Tempo" value={tempoText(p.tempo)} />
              </dl>
              <div className="sm:hidden text-right">
                <div className="num text-2xl font-bold">{p.points}</div>
                <div className="text-xs text-muted">{p.done} taken</div>
              </div>
            </li>
          ))}
        </ol>
        {board.players.length === 1 && (
          <p className="text-muted mt-3">Nog alleen jij. Laat je vriend een eigen profiel maken op dezelfde app om de strijd te starten.</p>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-extrabold">Records per taak</h2>
        <p className="text-muted mt-1">Beste tijd per speler. De kroon gaat naar de snelste.</p>
        {board.records.length === 0 ? (
          <p className="rounded-3xl bg-panel p-6 text-muted mt-4">Nog geen tijden. Doe een taak met de stopwatch om het eerste record te zetten.</p>
        ) : (
          <ul className="grid gap-3 mt-4 sm:grid-cols-2">
            {board.records.map((r) => (
              <li key={r.taskId} className="rounded-2xl bg-panel p-4">
                <div className="flex items-center gap-2 mb-3">
                  <TaskIcon name={r.icon} size={18} className="text-tier" />
                  <h3 className="font-semibold font-sans truncate">{r.name}</h3>
                  {r.parSeconds && <span className="ml-auto text-xs text-muted shrink-0">richttijd {formatDuration(r.parSeconds)}</span>}
                </div>
                <ol className="grid gap-1.5">
                  {r.times.map((t, i) => (
                    <li key={t.userId} className={`flex items-center gap-2 ${i === 0 ? '' : 'text-muted'}`}>
                      {i === 0 ? <Crown size={15} className="text-goud" /> : <span className="w-[15px]" />}
                      <span className={t.userId === me.id ? 'font-semibold' : ''}>{t.name}</span>
                      <span className="num ml-auto">{formatDuration(t.seconds)}</span>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dd className="num text-lg font-bold">{value}</dd>
      <dt className="text-xs text-muted">{label}</dt>
    </div>
  );
}
