import { useCallback, useEffect, useState } from 'react';
import { Check, Crown, Pencil, Play, Plus, Timer } from 'lucide-react';
import { api, type Task, type TaskWithStats } from '../api';
import { useApp } from '../App';
import { TaskIcon } from '../components/TaskIcon';
import { TaskEditor } from '../components/TaskEditor';
import { Button } from '../components/ui';
import { formatDuration, formatPar } from '../format';

export function Tasks() {
  const { me, doTask } = useApp();
  const [tasks, setTasks] = useState<TaskWithStats[] | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const load = useCallback(() => api.tasks().then(setTasks), []);
  useEffect(() => {
    load();
  }, [load, me.stats.points]);

  const openEditor = (t: Task | null) => {
    setEditing(t);
    setEditorOpen(true);
  };

  return (
    <div>
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-extrabold">Taken</h1>
          <p className="text-muted mt-1">Kies zelf wat je doet. Met de stopwatch verdien je tot 50% extra.</p>
        </div>
        <Button variant="secondary" onClick={() => openEditor(null)} className="shrink-0">
          <Plus size={18} /> <span className="hidden sm:inline">Taak toevoegen</span>
        </Button>
      </div>

      <ul className="rounded-3xl bg-panel divide-y divide-line overflow-hidden">
        {tasks
          ?.slice()
          .sort((a, b) => Number(b.id === me.assignment?.task.id) - Number(a.id === me.assignment?.task.id))
          .map((t) => {
          const isOpen = me.assignment?.task.id === t.id;
          const recordIsMine = t.record?.name === me.name;
          return (
            <li key={t.id} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5">
              <div className="size-11 shrink-0 rounded-xl bg-raised text-tier grid place-items-center">
                <TaskIcon name={t.icon} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                {isOpen && <span className="inline-block text-xs rounded-full bg-tier text-ink px-2 py-0.5 font-semibold mb-1">Je opdracht</span>}
                <h3 className="font-semibold font-sans leading-snug line-clamp-2">{t.name}</h3>
                <div className="text-sm text-muted flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                  <span><span className="num text-text">{t.points}</span> pt</span>
                  {t.timed && (
                    <span className="inline-flex items-center gap-1">
                      <Timer size={13} /> {formatPar(t.parSeconds)}
                    </span>
                  )}
                  {t.myBest != null && <span>Jouw best {formatDuration(t.myBest)}</span>}
                  {t.record && !recordIsMine && (
                    <span className="inline-flex items-center gap-1">
                      <Crown size={13} className="text-goud" /> {t.record.name} {formatDuration(t.record.seconds)}
                    </span>
                  )}
                  {t.record && recordIsMine && (
                    <span className="inline-flex items-center gap-1 text-goud">
                      <Crown size={13} /> Jij hebt het record
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => openEditor(t)}
                className="p-2 -mx-1 rounded-lg text-muted/70 hover:text-text hover:bg-raised"
                aria-label={`${t.name} bewerken`}
              >
                <Pencil size={16} />
              </button>
              <Button
                className="size-11 px-0 sm:w-28 sm:px-3 shrink-0"
                variant={isOpen ? 'primary' : 'secondary'}
                onClick={() => doTask(t, isOpen ? me.assignment!.id : null)}
                aria-label={t.timed ? `${t.name} starten` : `${t.name} gedaan`}
              >
                {t.timed ? <Play size={20} className="shrink-0" /> : <Check size={20} className="shrink-0" />}
                <span className="hidden sm:inline">{t.timed ? 'Start' : 'Gedaan'}</span>
              </Button>
            </li>
          );
        })}
        {tasks?.length === 0 && (
          <li className="p-6 text-center text-muted">
            Nog geen taken. Voeg je eerste taak toe om punten te verdienen.
          </li>
        )}
      </ul>

      <TaskEditor task={editing} open={editorOpen} onClose={() => setEditorOpen(false)} onSaved={load} />
    </div>
  );
}
