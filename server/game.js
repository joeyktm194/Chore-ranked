import { db } from './db.js';
import { localNow, startOfWeekLocal } from './time.js';
import { rankFor, scoreFor } from '../shared/ranks.js';

export function getTask(id) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
}

/** Zet opdrachten van eerdere dagen op verlopen. */
export function expireOldAssignments() {
  db.prepare("UPDATE assignments SET status = 'verlopen' WHERE status = 'open' AND local_date < ?").run(localNow().date);
}

export function openAssignment(userId) {
  expireOldAssignments();
  return db
    .prepare(
      `SELECT a.id, a.task_id, a.created_at, a.source, t.name, t.icon, t.points, t.timed, t.par_seconds
       FROM assignments a JOIN tasks t ON t.id = a.task_id
       WHERE a.user_id = ? AND a.status = 'open' ORDER BY a.id DESC LIMIT 1`
    )
    .get(userId);
}

/**
 * Kiest een taak: taken die je lang niet gedaan hebt krijgen meer kans,
 * taken die je vandaag al deed en de vorige opdracht worden overgeslagen.
 */
export function pickTask(userId) {
  const today = localNow().date;
  const tasks = db.prepare('SELECT * FROM tasks WHERE active = 1').all();
  if (tasks.length === 0) return null;
  const last = db.prepare('SELECT task_id FROM assignments WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
  const lastDone = new Map(
    db
      .prepare('SELECT task_id, MAX(finished_at) AS at FROM completions WHERE user_id = ? GROUP BY task_id')
      .all(userId)
      .map((r) => [r.task_id, r.at])
  );
  const now = Date.now();
  let pool = tasks
    .map((t) => {
      const at = lastDone.get(t.id);
      const days = at ? (now - new Date(at + 'Z').getTime()) / 86400000 : 7;
      return { task: t, days };
    })
    .filter(({ task, days }) => task.id !== last?.task_id && days >= 0.5);
  if (pool.length === 0) pool = tasks.map((t) => ({ task: t, days: 1 }));
  const weights = pool.map(({ days }) => 1 + Math.min(days, 7));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i].task;
  }
  return pool[pool.length - 1].task;
}

export function createAssignment(userId, source) {
  const task = pickTask(userId);
  if (!task) return null;
  db.prepare("UPDATE assignments SET status = 'overgeslagen' WHERE user_id = ? AND status = 'open'").run(userId);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO assignments (user_id, task_id, local_date, source) VALUES (?, ?, ?, ?)')
    .run(userId, task.id, localNow().date, source);
  return { id: Number(lastInsertRowid), task };
}

export function bestTime(userId, taskId) {
  return db
    .prepare('SELECT MIN(duration_seconds) AS best FROM completions WHERE user_id = ? AND task_id = ? AND duration_seconds IS NOT NULL')
    .get(userId, taskId).best;
}

/** Rondt een taak af en geeft de score terug. */
export function completeTask(userId, { taskId, assignmentId, startedAt, durationSeconds }) {
  const task = getTask(taskId);
  if (!task) throw new Error('Taak bestaat niet');
  let validAssignment = null;
  if (assignmentId) {
    validAssignment = db
      .prepare("SELECT id FROM assignments WHERE id = ? AND user_id = ? AND task_id = ? AND status = 'open'")
      .get(assignmentId, userId, taskId);
  }
  const previousBest = task.timed ? bestTime(userId, taskId) : null;
  const score = scoreFor(task, durationSeconds, !!validAssignment);
  const before = totalPoints(userId);
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO completions (user_id, task_id, assignment_id, started_at, finished_at, duration_seconds,
        base_points, speed_bonus, assignment_bonus, total_points)
       VALUES (?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      taskId,
      validAssignment?.id ?? null,
      startedAt ?? null,
      durationSeconds ?? null,
      score.base,
      score.speedBonus,
      score.assignmentBonus,
      score.total
    );
  if (validAssignment) db.prepare("UPDATE assignments SET status = 'gedaan' WHERE id = ?").run(validAssignment.id);
  const after = before + score.total;
  const rankBefore = rankFor(before);
  const rankAfter = rankFor(after);
  return {
    completionId: Number(lastInsertRowid),
    task: { id: task.id, name: task.name, icon: task.icon },
    durationSeconds: durationSeconds ?? null,
    parSeconds: task.par_seconds,
    score,
    newRecord: !!task.timed && durationSeconds != null && (previousBest == null || durationSeconds < previousBest),
    previousBest,
    rankBefore,
    rankAfter,
    promoted: rankAfter.label !== rankBefore.label,
  };
}

export function totalPoints(userId) {
  return db.prepare('SELECT COALESCE(SUM(total_points), 0) AS p FROM completions WHERE user_id = ?').get(userId).p;
}

/** Statistieken per speler, voor profiel en ranglijst. */
export function playerStats(userId) {
  const total = totalPoints(userId);
  const agg = db
    .prepare(
      `SELECT COUNT(*) AS done,
        COALESCE(SUM(speed_bonus), 0) AS speedBonus
       FROM completions WHERE user_id = ?`
    )
    .get(userId);
  const timed = db
    .prepare(
      `SELECT c.duration_seconds AS d, t.par_seconds AS par FROM completions c JOIN tasks t ON t.id = c.task_id
       WHERE c.user_id = ? AND c.duration_seconds IS NOT NULL AND t.par_seconds IS NOT NULL`
    )
    .all(userId);
  // Tempo: gemiddeld hoeveel procent sneller (+) of langzamer (-) dan de richttijd.
  const tempo = timed.length
    ? Math.round((timed.reduce((acc, r) => acc + (r.par - r.d) / r.par, 0) / timed.length) * 100)
    : null;
  const weekStart = startOfWeekLocal();
  const week = db
    .prepare(
      `SELECT COALESCE(SUM(total_points), 0) AS p, COUNT(*) AS n FROM completions
       WHERE user_id = ? AND date(finished_at, 'localtime') >= ?`
    )
    .get(userId, weekStart);
  const streak = streakDays(userId);
  return {
    points: total,
    rank: rankFor(total),
    done: agg.done,
    speedBonus: agg.speedBonus,
    tempo,
    timedCount: timed.length,
    weekPoints: week.p,
    weekDone: week.n,
    streak,
  };
}

/** Aantal opeenvolgende dagen (t/m vandaag of gisteren) met minstens één taak. */
function streakDays(userId) {
  const rows = db
    .prepare(
      `SELECT DISTINCT date(finished_at, 'localtime') AS d FROM completions WHERE user_id = ? ORDER BY d DESC LIMIT 400`
    )
    .all(userId)
    .map((r) => r.d);
  if (rows.length === 0) return 0;
  const set = new Set(rows);
  let day = new Date(localNow().date + 'T12:00:00Z');
  if (!set.has(day.toISOString().slice(0, 10))) day = new Date(day.getTime() - 86400000);
  let n = 0;
  while (set.has(day.toISOString().slice(0, 10))) {
    n++;
    day = new Date(day.getTime() - 86400000);
  }
  return n;
}
