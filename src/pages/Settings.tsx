import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { api, IS_DEMO } from '../api';
import { useApp } from '../App';
import { Button, ErrorText } from '../components/ui';
import { DAY_NAMES } from '../format';
import { disablePush, enablePush, pushState, type PushState } from '../push';

const PUSH_TEXT: Record<PushState, string> = {
  demo: 'In deze demo werken meldingen niet. Op je eigen pc krijg je ze op de ingestelde momenten.',
  on: 'Meldingen staan aan op dit apparaat.',
  off: 'Meldingen staan uit op dit apparaat.',
  denied: 'Je browser blokkeert meldingen voor deze site. Sta ze toe in de site-instellingen van je browser.',
  insecure: 'Meldingen werken alleen via een https-adres. Open de app via je Tailscale https-adres (zie de handleiding).',
  'ios-install': 'Op iPhone werken meldingen pas als je de app aan je beginscherm toevoegt: tik op Delen en dan "Zet op beginscherm".',
  unsupported: 'Deze browser ondersteunt geen meldingen.',
};

const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0];

export function Settings() {
  const { me, refresh } = useApp();
  const [push, setPush] = useState<PushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState('');
  const [enabled, setEnabled] = useState(me.notifications.enabled);
  const [days, setDays] = useState<number[]>(me.notifications.days);
  const [times, setTimes] = useState<string[]>(me.notifications.times);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    pushState().then(setPush);
  }, []);

  async function togglePush() {
    setPushBusy(true);
    setPushMsg('');
    try {
      setPush(push === 'on' ? await disablePush() : await enablePush());
    } catch (e) {
      setPushMsg((e as Error).message);
    } finally {
      setPushBusy(false);
    }
  }

  async function test() {
    setPushMsg('');
    try {
      await api.testPush();
      setPushMsg('Testmelding verstuurd.');
    } catch (e) {
      setPushMsg((e as Error).message);
    }
  }

  async function saveSchedule() {
    const s = await api.saveNotifications({ enabled, days, times: times.filter(Boolean) });
    setTimes(s.times);
    setSaved('Opgeslagen.');
    setTimeout(() => setSaved(''), 2000);
    refresh();
  }

  return (
    <div className="grid gap-6 max-w-2xl">
      <h1 className="text-3xl font-extrabold">Instellingen</h1>

      <section className="rounded-3xl bg-panel p-5 sm:p-6">
        <h2 className="text-xl font-bold">Meldingen op dit apparaat</h2>
        <p className="text-muted mt-1">{push ? PUSH_TEXT[push] : ' '}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {(push === 'on' || push === 'off') && (
            <Button variant={push === 'on' ? 'secondary' : 'primary'} onClick={togglePush} disabled={pushBusy}>
              {push === 'on' ? 'Meldingen uitzetten' : 'Meldingen aanzetten'}
            </Button>
          )}
          {push === 'on' && (
            <Button variant="secondary" onClick={test}>
              Testmelding sturen
            </Button>
          )}
        </div>
        {pushMsg && <p className="text-sm mt-2 text-muted" role="status">{pushMsg}</p>}
      </section>

      <section className="rounded-3xl bg-panel p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Opdrachten op vaste momenten</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-[var(--color-tier)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Aan
          </label>
        </div>
        <p className="text-muted mt-1">Op deze momenten kiest de app een taak voor je en stuurt een melding.</p>

        <fieldset className="mt-5" disabled={!enabled}>
          <legend className="text-sm text-muted mb-2">Dagen</legend>
          <div className="flex flex-wrap gap-2">
            {ORDERED_DAYS.map((d) => {
              const on = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                  className={`size-11 rounded-xl font-semibold disabled:opacity-50 ${on ? 'bg-tier text-ink' : 'bg-raised text-muted'}`}
                >
                  {DAY_NAMES[d]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-5" disabled={!enabled}>
          <legend className="text-sm text-muted mb-2">Tijden</legend>
          <div className="flex flex-wrap gap-2">
            {times.map((t, i) => (
              <div key={i} className="flex items-center rounded-xl bg-raised pl-3">
                <input
                  type="time"
                  value={t}
                  aria-label={`Tijd ${i + 1}`}
                  onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))}
                  className="num bg-transparent h-11 outline-none [color-scheme:dark]"
                />
                <button type="button" onClick={() => setTimes(times.filter((_, j) => j !== i))} className="p-2.5 text-muted hover:text-text" aria-label="Tijd verwijderen">
                  <X size={16} />
                </button>
              </div>
            ))}
            {times.length < 8 && (
              <Button variant="ghost" type="button" onClick={() => setTimes([...times, '12:00'])}>
                <Plus size={16} /> Tijd toevoegen
              </Button>
            )}
          </div>
        </fieldset>

        <div className="flex items-center gap-3 mt-6">
          <Button onClick={saveSchedule}>Opslaan</Button>
          <span className="text-sm text-good" role="status">{saved}</span>
        </div>
      </section>

      {!IS_DEMO && <PinForm />}

      <section className="rounded-3xl bg-panel p-5 sm:p-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{IS_DEMO ? 'Demo opnieuw beginnen' : 'Uitloggen'}</h2>
          <p className="text-muted">{IS_DEMO ? 'Wist je punten in deze demo en zet de voorbeelddata terug.' : `Je bent ingelogd als ${me.name}.`}</p>
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            await api.logout();
            location.reload();
          }}
        >
          {IS_DEMO ? 'Opnieuw beginnen' : 'Uitloggen'}
        </Button>
      </section>
    </div>
  );
}

function PinForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const cls = 'h-11 w-full rounded-xl bg-ink border border-line px-3 num tracking-[0.3em] focus:border-tier outline-none';
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.changePin(current, next);
      setCurrent('');
      setNext('');
      setMsg('Pincode gewijzigd.');
    } catch (err) {
      setError((err as Error).message);
    }
  }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);
  return (
    <form onSubmit={submit} className="rounded-3xl bg-panel p-5 sm:p-6">
      <h2 className="text-xl font-bold">Pincode wijzigen</h2>
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        <label className="grid gap-1.5">
          <span className="text-sm text-muted">Huidige pincode</span>
          <input className={cls} type="password" inputMode="numeric" value={current} onChange={(e) => setCurrent(digits(e.target.value))} autoComplete="current-password" />
        </label>
        <label className="grid gap-1.5">
          <span className="text-sm text-muted">Nieuwe pincode</span>
          <input className={cls} type="password" inputMode="numeric" value={next} onChange={(e) => setNext(digits(e.target.value))} autoComplete="new-password" />
        </label>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3 mt-4">
        <Button type="submit" variant="secondary" disabled={current.length < 4 || next.length < 4}>
          Pincode wijzigen
        </Button>
        <span className="text-sm text-good" role="status">{msg}</span>
      </div>
    </form>
  );
}
