import { db } from './db.js';
import { localNow } from './time.js';
import { openAssignment, createAssignment, expireOldAssignments } from './game.js';
import { notifyUser } from './push.js';

const NUDGES = [
  'Tijd om punten te scoren.',
  'Je rank klimt niet vanzelf.',
  'Even opstaan, even scoren.',
  'Je tegenstander zit ook niet stil.',
];

/** Controleert elke 20 seconden of er een meldmoment is. */
export function startScheduler() {
  const tick = async () => {
    try {
      expireOldAssignments();
      const now = localNow();
      const users = db.prepare('SELECT * FROM users WHERE notify_enabled = 1').all();
      for (const u of users) {
        const days = JSON.parse(u.notify_days);
        const times = JSON.parse(u.notify_times);
        if (!days.includes(now.weekday) || !times.includes(now.time)) continue;
        const key = `${u.id}|${now.date}|${now.time}`;
        const { changes } = db.prepare('INSERT OR IGNORE INTO fired (key) VALUES (?)').run(key);
        if (!changes) continue;
        const existing = openAssignment(u.id);
        const task = existing ? { name: existing.name, points: existing.points } : createAssignment(u.id, 'melding')?.task;
        if (!task) continue;
        const nudge = NUDGES[Math.floor(Math.random() * NUDGES.length)];
        await notifyUser(u.id, {
          title: existing ? `Nog open: ${task.name}` : `Nieuwe opdracht: ${task.name}`,
          body: `${task.points} punten + 5 opdrachtbonus. ${nudge}`,
          url: '/',
          tag: 'opdracht',
        });
        console.log(`[melding] ${u.name}: ${task.name}`);
      }
    } catch (err) {
      console.error('[scheduler]', err);
    }
  };
  tick();
  setInterval(tick, 20000);
}
