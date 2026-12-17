import express from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { db } from './db.js';
import { vapidPublicKey, saveSubscription, removeSubscription, notifyUser } from './push.js';
import { openAssignment, createAssignment, completeTask, playerStats, getTask, bestTime } from './game.js';
import { startScheduler } from './scheduler.js';

const app = express();
app.use(express.json());
app.use(cookieParser());

const COOKIE = 'cr_session';

// ---------- helpers ----------
function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}
function checkPin(pin, stored) {
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}
function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', maxAge: 365 * 86400000 });
}
function auth(req, res, next) {
  const token = req.cookies[COOKIE];
  const row = token && db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token);
  if (!row) return res.status(401).json({ error: 'Log eerst in.' });
  req.user = row;
  next();
}
const wrap = (fn) => (req, res) => {
  try {
    const out = fn(req, res);
    if (out instanceof Promise) out.catch((e) => res.status(400).json({ error: e.message }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
const validPin = (pin) => /^\d{4,8}$/.test(String(pin ?? ''));
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function taskDto(t) {
  return { id: t.id, name: t.name, icon: t.icon, points: t.points, timed: !!t.timed, parSeconds: t.par_seconds };
}
function activeRun(userId) {
  const r = db
    .prepare('SELECT r.*, t.name, t.icon, t.points, t.par_seconds FROM runs r JOIN tasks t ON t.id = r.task_id WHERE r.user_id = ?')
    .get(userId);
  if (!r) return null;
  return {
    taskId: r.task_id,
    assignmentId: r.assignment_id,
    startedAt: r.started_at,
    task: { id: r.task_id, name: r.name, icon: r.icon, points: r.points, timed: true, parSeconds: r.par_seconds },
    best: bestTime(userId, r.task_id),
  };
}
function assignmentDto(a) {
  if (!a) return null;
  return { id: a.id, source: a.source, createdAt: a.created_at, task: taskDto({ ...a, id: a.task_id }) };
}

// ---------- accounts ----------
app.get('/api/users', (req, res) => {
  res.json(db.prepare('SELECT id, name FROM users ORDER BY name').all());
});

app.post(
  '/api/register',
  wrap((req, res) => {
    const name = String(req.body.name ?? '').trim();
    if (name.length < 2 || name.length > 20) throw new Error('Kies een naam van 2 tot 20 tekens.');
    if (!validPin(req.body.pin)) throw new Error('Je pincode moet 4 tot 8 cijfers zijn.');
    if (db.prepare('SELECT 1 FROM users WHERE name = ?').get(name)) throw new Error('Die naam is al bezet.');
    const { lastInsertRowid } = db.prepare('INSERT INTO users (name, pin_hash) VALUES (?, ?)').run(name, hashPin(req.body.pin));
    startSession(res, Number(lastInsertRowid));
    res.json({ ok: true });
  })
);

const failedLogins = new Map();
app.post(
  '/api/login',
  wrap((req, res) => {
    const id = Number(req.body.userId);
    const f = failedLogins.get(id);
    if (f && f.count >= 5 && Date.now() - f.at < 60000) throw new Error('Te vaak fout. Probeer het over een minuut opnieuw.');
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user || !checkPin(req.body.pin ?? '', user.pin_hash)) {
      const count = f && Date.now() - f.at < 60000 ? f.count + 1 : 1;
      failedLogins.set(id, { count, at: Date.now() });
      throw new Error('Pincode klopt niet.');
    }
    failedLogins.delete(id);
    startSession(res, user.id);
    res.json({ ok: true });
  })
);

app.post('/api/logout', (req, res) => {
  const token = req.cookies[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

// ---------- me ----------
app.get('/api/me', auth, (req, res) => {
  const u = req.user;
  res.json({
    id: u.id,
    name: u.name,
    stats: playerStats(u.id),
    run: activeRun(u.id),
    assignment: assignmentDto(openAssignment(u.id)),
    notifications: {
      enabled: !!u.notify_enabled,
      days: JSON.parse(u.notify_days),
      times: JSON.parse(u.notify_times),
    },
  });
});

// ---------- tasks ----------
app.get('/api/tasks', auth, (req, res) => {
  const tasks = db.prepare('SELECT * FROM tasks WHERE active = 1 ORDER BY points DESC, name').all();
  const records = db
    .prepare(
      `SELECT c.task_id, u.name, MIN(c.duration_seconds) AS best FROM completions c JOIN users u ON u.id = c.user_id
       WHERE c.duration_seconds IS NOT NULL GROUP BY c.task_id, c.user_id`
    )
    .all();
  const counts = db.prepare('SELECT task_id, COUNT(*) AS n FROM completions WHERE user_id = ? GROUP BY task_id').all(req.user.id);
  const countMap = new Map(counts.map((c) => [c.task_id, c.n]));
  res.json(
    tasks.map((t) => {
      const recs = records.filter((r) => r.task_id === t.id).sort((a, b) => a.best - b.best);
      return {
        ...taskDto(t),
        myBest: recs.find((r) => r.name === req.user.name)?.best ?? null,
        record: recs[0] ? { name: recs[0].name, seconds: recs[0].best } : null,
        myCount: countMap.get(t.id) ?? 0,
      };
    })
  );
});

function readTaskBody(body) {
  const name = String(body.name ?? '').trim();
  if (name.length < 2 || name.length > 60) throw new Error('Geef de taak een naam van 2 tot 60 tekens.');
  const points = Number(body.points);
  if (!Number.isInteger(points) || points < 1 || points > 200) throw new Error('Punten moeten tussen 1 en 200 liggen.');
  const timed = body.timed ? 1 : 0;
  let par = null;
  if (timed) {
    par = Number(body.parSeconds);
    if (!Number.isInteger(par) || par < 10 || par > 4 * 3600) throw new Error('Geef een richttijd tussen 10 seconden en 4 uur.');
  }
  const icon = String(body.icon ?? 'sparkles').slice(0, 40);
  return { name, points, timed, par, icon };
}

app.post(
  '/api/tasks',
  auth,
  wrap((req, res) => {
    const t = readTaskBody(req.body);
    const { lastInsertRowid } = db
      .prepare('INSERT INTO tasks (name, icon, points, timed, par_seconds) VALUES (?, ?, ?, ?, ?)')
      .run(t.name, t.icon, t.points, t.timed, t.par);
    res.json(taskDto(getTask(Number(lastInsertRowid))));
  })
);

app.put(
  '/api/tasks/:id',
  auth,
  wrap((req, res) => {
    const t = readTaskBody(req.body);
    db.prepare('UPDATE tasks SET name = ?, icon = ?, points = ?, timed = ?, par_seconds = ? WHERE id = ?').run(
      t.name,
      t.icon,
      t.points,
      t.timed,
      t.par,
      Number(req.params.id)
    );
    res.json(taskDto(getTask(Number(req.params.id))));
  })
);

app.delete(
  '/api/tasks/:id',
  auth,
  wrap((req, res) => {
    db.prepare('UPDATE tasks SET active = 0 WHERE id = ?').run(Number(req.params.id));
    db.prepare("UPDATE assignments SET status = 'overgeslagen' WHERE task_id = ? AND status = 'open'").run(Number(req.params.id));
    db.prepare('DELETE FROM runs WHERE task_id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  })
);

// ---------- doing tasks ----------
app.post(
  '/api/runs/start',
  auth,
  wrap((req, res) => {
    const task = getTask(Number(req.body.taskId));
    if (!task || !task.active) throw new Error('Taak bestaat niet.');
    if (!task.timed) throw new Error('Deze taak heeft geen stopwatch.');
    db.prepare(
      `INSERT INTO runs (user_id, task_id, assignment_id, started_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET task_id = excluded.task_id, assignment_id = excluded.assignment_id, started_at = excluded.started_at`
    ).run(req.user.id, task.id, req.body.assignmentId ?? null, new Date().toISOString());
    res.json(activeRun(req.user.id));
  })
);

app.post(
  '/api/runs/finish',
  auth,
  wrap((req, res) => {
    const run = db.prepare('SELECT * FROM runs WHERE user_id = ?').get(req.user.id);
    if (!run) throw new Error('Er loopt geen stopwatch.');
    const duration = Math.max(1, Math.round((Date.now() - new Date(run.started_at).getTime()) / 1000));
    db.prepare('DELETE FROM runs WHERE user_id = ?').run(req.user.id);
    res.json(
      completeTask(req.user.id, {
        taskId: run.task_id,
        assignmentId: run.assignment_id,
        startedAt: run.started_at,
        durationSeconds: duration,
      })
    );
  })
);

app.post('/api/runs/cancel', auth, (req, res) => {
  db.prepare('DELETE FROM runs WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

app.post(
  '/api/complete',
  auth,
  wrap((req, res) => {
    const task = getTask(Number(req.body.taskId));
    if (!task || !task.active) throw new Error('Taak bestaat niet.');
    if (task.timed) throw new Error('Start voor deze taak de stopwatch.');
    res.json(completeTask(req.user.id, { taskId: task.id, assignmentId: req.body.assignmentId ?? null }));
  })
);

app.post(
  '/api/assignments/new',
  auth,
  wrap((req, res) => {
    const a = createAssignment(req.user.id, 'zelf');
    if (!a) throw new Error('Er zijn nog geen taken. Voeg er eerst een toe.');
    res.json(assignmentDto(openAssignment(req.user.id)));
  })
);

app.post(
  '/api/assignments/:id/skip',
  auth,
  wrap((req, res) => {
    db.prepare("UPDATE assignments SET status = 'overgeslagen' WHERE id = ? AND user_id = ?").run(Number(req.params.id), req.user.id);
    res.json({ ok: true });
  })
);

// ---------- stats ----------
app.get('/api/leaderboard', auth, (req, res) => {
  const users = db.prepare('SELECT id, name FROM users').all();
  const players = users.map((u) => ({ id: u.id, name: u.name, ...playerStats(u.id) })).sort((a, b) => b.points - a.points);
  const duels = db
    .prepare(
      `SELECT t.id AS taskId, t.name, t.icon, t.par_seconds AS par, u.id AS userId, u.name AS userName, MIN(c.duration_seconds) AS best
       FROM completions c JOIN tasks t ON t.id = c.task_id JOIN users u ON u.id = c.user_id
       WHERE c.duration_seconds IS NOT NULL AND t.active = 1
       GROUP BY t.id, u.id ORDER BY t.name`
    )
    .all();
  const byTask = new Map();
  for (const d of duels) {
    if (!byTask.has(d.taskId)) byTask.set(d.taskId, { taskId: d.taskId, name: d.name, icon: d.icon, parSeconds: d.par, times: [] });
    byTask.get(d.taskId).times.push({ userId: d.userId, name: d.userName, seconds: d.best });
  }
  for (const t of byTask.values()) t.times.sort((a, b) => a.seconds - b.seconds);
  res.json({ players, records: [...byTask.values()] });
});

app.get('/api/history', auth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.finished_at AS finishedAt, c.duration_seconds AS durationSeconds, c.base_points AS base,
        c.speed_bonus AS speedBonus, c.assignment_bonus AS assignmentBonus, c.total_points AS total,
        t.name, t.icon, t.par_seconds AS parSeconds
       FROM completions c JOIN tasks t ON t.id = c.task_id WHERE c.user_id = ? ORDER BY c.id DESC LIMIT 100`
    )
    .all(req.user.id);
  res.json(rows.map((r) => ({ ...r, finishedAt: r.finishedAt.replace(' ', 'T') + 'Z' })));
});

// ---------- notifications ----------
app.get('/api/push/key', (req, res) => res.json({ key: vapidPublicKey }));

app.post(
  '/api/push/subscribe',
  auth,
  wrap((req, res) => {
    const sub = req.body.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) throw new Error('Ongeldige melding-registratie.');
    saveSubscription(req.user.id, sub);
    res.json({ ok: true });
  })
);

app.post('/api/push/unsubscribe', auth, (req, res) => {
  if (req.body.endpoint) removeSubscription(req.body.endpoint);
  res.json({ ok: true });
});

app.post(
  '/api/push/test',
  auth,
  wrap(async (req, res) => {
    const sent = await notifyUser(req.user.id, {
      title: 'Testmelding',
      body: 'Meldingen werken. Je volgende opdracht komt op het ingestelde tijdstip.',
      url: '/',
    });
    if (!sent) throw new Error('Geen apparaat gevonden. Zet meldingen eerst aan op dit apparaat.');
    res.json({ sent });
  })
);

app.put(
  '/api/settings/notifications',
  auth,
  wrap((req, res) => {
    const days = [...new Set((req.body.days ?? []).map(Number))].filter((d) => d >= 0 && d <= 6).sort();
    const times = [...new Set(req.body.times ?? [])].filter((t) => TIME_RE.test(t)).sort();
    if (times.length > 8) throw new Error('Maximaal 8 meldmomenten per dag.');
    db.prepare('UPDATE users SET notify_enabled = ?, notify_days = ?, notify_times = ? WHERE id = ?').run(
      req.body.enabled ? 1 : 0,
      JSON.stringify(days),
      JSON.stringify(times),
      req.user.id
    );
    res.json({ enabled: !!req.body.enabled, days, times });
  })
);

app.put(
  '/api/settings/pin',
  auth,
  wrap((req, res) => {
    if (!checkPin(req.body.current ?? '', req.user.pin_hash)) throw new Error('Je huidige pincode klopt niet.');
    if (!validPin(req.body.next)) throw new Error('Je nieuwe pincode moet 4 tot 8 cijfers zijn.');
    db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hashPin(req.body.next), req.user.id);
    res.json({ ok: true });
  })
);

// ---------- static client ----------
const dist = path.resolve('dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.get('/', (req, res) => res.send('Draai eerst <code>npm run build</code>, of gebruik <code>npm run dev</code>.'));
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`Chore Ranked draait op http://localhost:${PORT}`);
  startScheduler();
});
