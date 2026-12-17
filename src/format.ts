export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null) return '–';
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatPar(seconds: number | null): string {
  if (!seconds) return '';
  if (seconds < 60) return `${seconds} sec`;
  const m = Math.round(seconds / 60);
  return `${m} min`;
}

const dayFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });

export function formatWhen(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const day = same(d, today) ? 'Vandaag' : same(d, yesterday) ? 'Gisteren' : dayFmt.format(d);
  return `${day}, ${timeFmt.format(d)}`;
}

export const DAY_NAMES = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];

const LONG_DAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

/** Eerstvolgende meldmoment, bijv. "vandaag om 13:00" of "maandag om 10:00". */
export function nextNotification(days: number[], times: string[], now = new Date()): string | null {
  if (!days.length || !times.length) return null;
  const sorted = [...times].sort();
  for (let offset = 0; offset < 8; offset++) {
    const d = new Date(now.getTime() + offset * 86400000);
    if (!days.includes(d.getDay())) continue;
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const t = offset === 0 ? sorted.find((x) => x > hhmm) : sorted[0];
    if (!t) continue;
    const day = offset === 0 ? 'vandaag' : offset === 1 ? 'morgen' : LONG_DAYS[d.getDay()];
    return `${day} om ${t}`;
  }
  return null;
}
