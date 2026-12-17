import { useEffect, useState, type FormEvent } from 'react';
import { api, type Task } from '../api';
import { Button, ErrorText, Sheet } from './ui';
import { ICONS, TaskIcon } from './TaskIcon';

const inputCls = 'w-full h-11 rounded-xl bg-ink border border-line px-3 text-[16px] focus:border-tier outline-none';

export function TaskEditor({ task, open, onClose, onSaved }: { task: Task | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('sparkles');
  const [points, setPoints] = useState(10);
  const [timed, setTimed] = useState(true);
  const [parMin, setParMin] = useState(5);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(task?.name ?? '');
    setIcon(task?.icon ?? 'sparkles');
    setPoints(task?.points ?? 10);
    setTimed(task?.timed ?? true);
    setParMin(task?.parSeconds ? Math.round((task.parSeconds / 60) * 10) / 10 : 5);
    setError('');
    setConfirmDelete(false);
  }, [open, task]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { name, icon, points, timed, parSeconds: timed ? Math.round(parMin * 60) : null };
    try {
      if (task) await api.updateTask(task.id, body);
      else await api.createTask(body);
      onSaved();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!task) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await api.deleteTask(task.id);
    onSaved();
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={task ? 'Taak bewerken' : 'Taak toevoegen'}>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-sm text-muted">Naam</span>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Bijvoorbeeld: badkamer poetsen" />
        </label>
        <fieldset>
          <legend className="text-sm text-muted mb-1.5">Icoon</legend>
          <div className="grid grid-cols-8 gap-1.5">
            {Object.keys(ICONS).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setIcon(k)}
                aria-label={k}
                aria-pressed={icon === k}
                className={`aspect-square rounded-lg grid place-items-center ${icon === k ? 'bg-tier text-ink' : 'bg-ink text-muted hover:text-text'}`}
              >
                <TaskIcon name={k} size={18} />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-1.5">
          <span className="text-sm text-muted">Punten</span>
          <input className={`${inputCls} num`} type="number" min={1} max={200} value={points} onChange={(e) => setPoints(Number(e.target.value))} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-ink border border-line px-3 h-12">
          <span>Stopwatch gebruiken</span>
          <input type="checkbox" className="size-5 accent-[var(--color-tier)]" checked={timed} onChange={(e) => setTimed(e.target.checked)} />
        </label>
        {timed && (
          <label className="grid gap-1.5">
            <span className="text-sm text-muted">Richttijd in minuten. Sneller dan dit levert een snelheidsbonus op.</span>
            <input className={`${inputCls} num`} type="number" min={0.2} step={0.5} value={parMin} onChange={(e) => setParMin(Number(e.target.value))} />
          </label>
        )}
        <ErrorText>{error}</ErrorText>
        {confirmDelete && <p className="text-sm text-muted">Tik nogmaals om te verwijderen. Je behaalde punten blijven staan.</p>}
        <div className="flex gap-2">
          {task && (
            <Button type="button" variant="danger" onClick={remove}>
              {confirmDelete ? 'Ja, verwijderen' : 'Verwijderen'}
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={busy}>
            {task ? 'Opslaan' : 'Toevoegen'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
