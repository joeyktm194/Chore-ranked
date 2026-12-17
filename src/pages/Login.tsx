import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { Button, ErrorText } from '../components/ui';
import { RankCrest } from '../components/RankCrest';
import { rankFor } from '../../shared/ranks.js';

type Mode = { kind: 'pick' } | { kind: 'pin'; user: { id: number; name: string } } | { kind: 'new' };

const inputCls =
  'w-full h-12 rounded-xl bg-ink border border-line px-4 text-[16px] placeholder:text-muted/70 focus:border-tier outline-none';

export function Login({ onDone }: { onDone: () => void }) {
  const [users, setUsers] = useState<{ id: number; name: string }[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'pick' });
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.users().then((u) => {
      setUsers(u);
      if (u.length === 0) setMode({ kind: 'new' });
    });
  }, []);

  const reset = (m: Mode) => {
    setMode(m);
    setPin('');
    setError('');
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode.kind === 'pin') await api.login(mode.user.id, pin);
      else await api.register(name, pin);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ladder = [0, 300, 800, 1600, 3000].map((p) => rankFor(p));

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-5 py-10">
      <div className="flex items-end gap-1 mb-6" aria-hidden>
        {ladder.map((r, i) => (
          <div key={r.tier} style={{ opacity: 0.45 + i * 0.14 }}>
            <RankCrest rank={r} size={28 + i * 7} showPips={false} />
          </div>
        ))}
      </div>
      <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-center">
        Chore <span className="text-tier">Ranked</span>
      </h1>
      <p className="text-muted mt-2 text-center max-w-xs">Doe je taken, pak je punten en klim van Brons naar Diamant.</p>

      <div className="w-full max-w-sm mt-8 rounded-3xl bg-panel p-5">
        {mode.kind === 'pick' && (
          <>
            <h2 className="text-lg font-bold mb-3">Wie ben jij?</h2>
            <div className="grid gap-2">
              {users?.map((u) => (
                <button
                  key={u.id}
                  onClick={() => reset({ kind: 'pin', user: u })}
                  className="h-12 rounded-xl bg-raised hover:bg-line text-left px-4 font-medium"
                >
                  {u.name}
                </button>
              ))}
            </div>
            <Button variant="ghost" className="w-full mt-3" onClick={() => reset({ kind: 'new' })}>
              Nieuw profiel maken
            </Button>
          </>
        )}

        {mode.kind !== 'pick' && (
          <form onSubmit={submit} className="grid gap-3">
            <div className="flex items-center gap-2">
              {users && users.length > 0 && (
                <button type="button" onClick={() => reset({ kind: 'pick' })} className="p-1 -ml-1 text-muted hover:text-text" aria-label="Terug">
                  <ArrowLeft size={20} />
                </button>
              )}
              <h2 className="text-lg font-bold">{mode.kind === 'pin' ? `Hoi ${mode.user.name}` : 'Nieuw profiel'}</h2>
            </div>
            {mode.kind === 'new' && (
              <label className="grid gap-1.5">
                <span className="text-sm text-muted">Naam</span>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoFocus autoComplete="nickname" />
              </label>
            )}
            <label className="grid gap-1.5">
              <span className="text-sm text-muted">{mode.kind === 'new' ? 'Kies een pincode (4 tot 8 cijfers)' : 'Pincode'}</span>
              <input
                className={`${inputCls} num tracking-[0.4em] text-xl`}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                inputMode="numeric"
                type="password"
                autoComplete={mode.kind === 'new' ? 'new-password' : 'current-password'}
                autoFocus={mode.kind === 'pin'}
              />
            </label>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={busy || pin.length < 4 || (mode.kind === 'new' && name.trim().length < 2)}>
              {mode.kind === 'pin' ? 'Inloggen' : 'Profiel maken'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
