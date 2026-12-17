const TZ = process.env.TZ_NAME || 'Europe/Amsterdam';

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

const WEEKDAYS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };

/** Lokale datum/tijd in de ingestelde tijdzone. */
export function localNow(date = new Date()) {
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    weekday: WEEKDAYS[parts.weekday],
  };
}

/** Lokale datum (YYYY-MM-DD) van een ISO-tijdstip. */
export function localDateOf(iso) {
  return localNow(new Date(iso)).date;
}

/** Lokale datum van de maandag van deze week. */
export function startOfWeekLocal(date = new Date()) {
  const { weekday } = localNow(date);
  const daysBack = (weekday + 6) % 7;
  return localNow(new Date(date.getTime() - daysBack * 86400000)).date;
}
