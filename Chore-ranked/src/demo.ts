// Demo-versie van de API: alles draait in de browser en wordt (waar mogelijk) in localStorage bewaard.
import type { Api, Assignment, HistoryItem, Me, Result, Run, Task, TaskWithStats } from './api';
import { rankFor, scoreFor } from '../shared/ranks.js';

type Completion = {
  id: number;
  userId: number;
  taskId: number;
  assignmentId: number | null;
  finishedAt: string;
  durationSeconds: number | null;
  base: number;
  speedBonus: number;
  assignmentBonus: number;
  total: number;
};
type DbTask = Task & { active: boolean };
type DbAssignment = { id: number; userId: number; taskId: number; date: string; status: string; source: 'melding' | 'zelf'; createdAt: string };
type State = {
  v: 1;
  me: number;
  users: { id: number; name: string }[];
  tasks: DbTask[];
  completions: Completion[];
  assignments: DbAssignment[];
  run: { taskId: number; assignmentId: number | null; startedAt: string } | null;
  notifications: Me['notifications'];
  nextId: number;
};

const KEY = 'chore-ranked-demo-v1';
const ME = 1;
const RIVAL = 2;

const DEFAULT_TASKS: [string, string, number, boolean, number | null][] = [
  ['Vieze kleren in de wasmand', 'shirt', 5, true, 120],
  ['Bed verschonen', 'bed-double', 30, true, 600],
  ['Kamer stofzuigen', 'wind', 20, true, 600],
  ['Rondje lopen', 'footprints', 25, false, null],
  ['Vaatwasser uitruimen', 'utensils', 15, true, 300],
  ['Bureau opruimen', 'monitor', 15, true, 300],
  ['Vuilnis buiten zetten', 'trash-2', 10, true, 180],
  ['Was ophangen', 'washing-machine', 15, true, 420],
  ['Wastafel en spiegel schoonmaken', 'droplets', 20, true, 420],
  ['Planten water geven', 'sprout', 5, false, null],
  ['10 minuten opruimen', 'timer', 15, false, null],
];

const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function seed(): State {
  const tasks: DbTask[] = DEFAULT_TASKS.map(([name, icon, points, timed, parSeconds], i) => ({
    id: i + 1, name, icon, points, timed, parSeconds, active: true,
  }));
  const completions: Completion[] = [];
  let id = 1;
  // Voorbeeldgeschiedenis van de tegenstander, zodat de ranglijst iets laat zien.
  const rivalPlan: [number, number | null, number][] = [
    [2, 470, 3], [3, 410, 3], [5, 190, 2], [7, 95, 2], [1, 70, 1], [4, null, 1], [9, 360, 1], [6, 260, 0], [3, 520, 0], [10, null, 0],
  ];
  for (const [taskId, dur, daysAgo] of rivalPlan) {
    const t = tasks[taskId - 1];
    const s = scoreFor({ points: t.points, timed: t.timed, par_seconds: t.parSeconds }, dur, false);
    const at = new Date(Date.now() - daysAgo * 86400000 - (id * 37 % 300) * 60000);
    completions.push({ id: id++, userId: RIVAL, taskId, assignmentId: null, finishedAt: at.toISOString(), durationSeconds: dur, base: s.base, speedBonus: s.speedBonus, assignmentBonus: s.assignmentBonus, total: s.total });
  }
  return {
    v: 1,
    me: ME,
    users: [{ id: ME, name: 'Demo' }, { id: RIVAL, name: 'Sam' }],
    tasks,
    completions,
    assignments: [],
    run: null,
    notifications: { enabled: true, days: [1, 2, 3], times: ['10:00', '13:00', '16:00'] },
    nextId: 1000,
  };
}

let memory: State | null = null;
function load(): State {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) memory = JSON.parse(raw) as State;
  } catch {
    /* geen opslag beschikbaar: alleen in geheugen */
  }
  memory ??= seed();
  return memory;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* negeren */
  }
}
export function resetDemo() {
  memory = seed();
  save();
}

const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 60));
const taskOf = (s: State, id: number) => s.tasks.find((t) => t.id === id)!;
const pub = (t: DbTask): Task => ({ id: t.id, name: t.name, icon: t.icon, points: t.points, timed: t.timed, parSeconds: t.parSeconds });
const totalOf = (s: State, uid: number) => s.completions.filter((c) => c.userId === uid).reduce((a, c) => a + c.total, 0);
const bestOf = (s: State, uid: number, tid: number) => {
  const times = s.completions.filter((c) => c.userId === uid && c.taskId === tid && c.durationSeconds != null).map((c) => c.durationSeconds!);
  return times.length ? Math.min(...times) : null;
};

function stats(s: State, uid: number) {
  const mine = s.completions.filter((c) => c.userId === uid);
  const points = totalOf(s, uid);
  const timed = mine.filter((c) => c.durationSeconds != null && taskOf(s, c.taskId).parSeconds);
  const tempo = timed.length
    ? Math.round((timed.reduce((a, c) => { const par = taskOf(s, c.taskId).parSeconds!; return a + (par - c.durationSeconds!) / par; }, 0) / timed.length) * 100)
    : null;
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const weekStart = today(monday);
  const week = mine.filter((c) => today(new Date(c.finishedAt)) >= weekStart);
  const days = new Set(mine.map((c) => today(new Date(c.finishedAt))));
  let d = new Date();
  if (!days.has(today(d))) d = new Date(d.getTime() - 86400000);
  let streak = 0;
  while (days.has(today(d))) { streak++; d = new Date(d.getTime() - 86400000); }
  return {
    points,
    rank: rankFor(points),
    done: mine.length,
    speedBonus: mine.reduce((a, c) => a + c.speedBonus, 0),
    tempo,
    timedCount: timed.length,
    weekPoints: week.reduce((a, c) => a + c.total, 0),
    weekDone: week.length,
    streak,
  };
}

function openAssignment(s: State): Assignment | null {
  for (const a of s.assignments) if (a.status === 'open' && a.date < today()) a.status = 'verlopen';
  const a = [...s.assignments].reverse().find((x) => x.userId === s.me && x.status === 'open');
  return a ? { id: a.id, source: a.source, createdAt: a.createdAt, task: pub(taskOf(s, a.taskId)) } : null;
}

function complete(s: State, taskId: number, assignmentId: number | null, duration: number | null): Result {
  const t = taskOf(s, taskId);
  const a = assignmentId ? s.assignments.find((x) => x.id === assignmentId && x.status === 'open' && x.taskId === taskId) : undefined;
  const previousBest = t.timed ? bestOf(s, s.me, taskId) : null;
  const score = scoreFor({ points: t.points, timed: t.timed, par_seconds: t.parSeconds }, duration, !!a);
  const before = totalOf(s, s.me);
  const id = s.nextId++;
  s.completions.push({ id, userId: s.me, taskId, assignmentId: a?.id ?? null, finishedAt: new Date().toISOString(), durationSeconds: duration, base: score.base, speedBonus: score.speedBonus, assignmentBonus: score.assignmentBonus, total: score.total });
  if (a) a.status = 'gedaan';
  save();
  const rankBefore = rankFor(before);
  const rankAfter = rankFor(before + score.total);
  return {
    completionId: id,
    task: { id: t.id, name: t.name, icon: t.icon },
    durationSeconds: duration,
    parSeconds: t.parSeconds,
    score,
    newRecord: t.timed && duration != null && (previousBest == null || duration < previousBest),
    previousBest,
    rankBefore,
    rankAfter,
    promoted: rankAfter.label !== rankBefore.label,
  };
}

function validateTask(t: Omit<Task, 'id'>) {
  if (t.name.trim().length < 2 || t.name.trim().length > 60) throw new Error('Geef de taak een naam van 2 tot 60 tekens.');
  if (!Number.isInteger(t.points) || t.points < 1 || t.points > 200) throw new Error('Punten moeten tussen 1 en 200 liggen.');
  if (t.timed && (!t.parSeconds || t.parSeconds < 10 || t.parSeconds > 4 * 3600)) throw new Error('Geef een richttijd tussen 10 seconden en 4 uur.');
}

const unsupported = async (): Promise<never> => {
  throw new Error('Dit werkt niet in de demo.');
};

export const demoApi: Api = {
  users: async () => delay(load().users),
  register: unsupported,
  login: unsupported,
  logout: async () => {
    resetDemo();
    return delay({});
  },
  me: async () => {
    const s = load();
    const run: Run | null = s.run
      ? { ...s.run, task: pub(taskOf(s, s.run.taskId)), best: bestOf(s, s.me, s.run.taskId) }
      : null;
    return delay({ id: s.me, name: 'Demo', stats: stats(s, s.me), run, assignment: openAssignment(s), notifications: s.notifications });
  },
  tasks: async () => {
    const s = load();
    const list: TaskWithStats[] = s.tasks
      .filter((t) => t.active)
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
      .map((t) => {
        const recs = s.users
          .map((u) => ({ name: u.name, uid: u.id, seconds: bestOf(s, u.id, t.id) }))
          .filter((r) => r.seconds != null)
          .sort((a, b) => a.seconds! - b.seconds!);
        return {
          ...pub(t),
          myBest: bestOf(s, s.me, t.id),
          record: recs[0] ? { name: recs[0].name, seconds: recs[0].seconds! } : null,
          myCount: s.completions.filter((c) => c.userId === s.me && c.taskId === t.id).length,
        };
      });
    return delay(list);
  },
  createTask: async (t) => {
    validateTask(t);
    const s = load();
    const task: DbTask = { ...t, name: t.name.trim(), parSeconds: t.timed ? t.parSeconds : null, id: s.nextId++, active: true };
    s.tasks.push(task);
    save();
    return delay(pub(task));
  },
  updateTask: async (id, t) => {
    validateTask(t);
    const s = load();
    const task = taskOf(s, id);
    Object.assign(task, { ...t, name: t.name.trim(), parSeconds: t.timed ? t.parSeconds : null });
    save();
    return delay(pub(task));
  },
  deleteTask: async (id) => {
    const s = load();
    taskOf(s, id).active = false;
    s.assignments.forEach((a) => a.taskId === id && a.status === 'open' && (a.status = 'overgeslagen'));
    if (s.run?.taskId === id) s.run = null;
    save();
    return delay({});
  },
  startRun: async (taskId, assignmentId) => {
    const s = load();
    s.run = { taskId, assignmentId: assignmentId ?? null, startedAt: new Date().toISOString() };
    save();
    return delay({ ...s.run, task: pub(taskOf(s, taskId)), best: bestOf(s, s.me, taskId) });
  },
  finishRun: async () => {
    const s = load();
    if (!s.run) throw new Error('Er loopt geen stopwatch.');
    const duration = Math.max(1, Math.round((Date.now() - new Date(s.run.startedAt).getTime()) / 1000));
    const { taskId, assignmentId } = s.run;
    s.run = null;
    return delay(complete(s, taskId, assignmentId, duration));
  },
  cancelRun: async () => {
    load().run = null;
    save();
    return delay({});
  },
  complete: async (taskId, assignmentId) => delay(complete(load(), taskId, assignmentId ?? null, null)),
  newAssignment: async () => {
    const s = load();
    const last = [...s.assignments].reverse().find((a) => a.userId === s.me);
    const doneToday = new Set(s.completions.filter((c) => c.userId === s.me && today(new Date(c.finishedAt)) === today()).map((c) => c.taskId));
    let pool = s.tasks.filter((t) => t.active && t.id !== last?.taskId && !doneToday.has(t.id));
    if (!pool.length) pool = s.tasks.filter((t) => t.active);
    if (!pool.length) throw new Error('Er zijn nog geen taken. Voeg er eerst een toe.');
    const t = pool[Math.floor(Math.random() * pool.length)];
    s.assignments.forEach((a) => a.userId === s.me && a.status === 'open' && (a.status = 'overgeslagen'));
    s.assignments.push({ id: s.nextId++, userId: s.me, taskId: t.id, date: today(), status: 'open', source: 'zelf', createdAt: new Date().toISOString() });
    save();
    return delay(openAssignment(s)!);
  },
  skipAssignment: async (id) => {
    const a = load().assignments.find((x) => x.id === id);
    if (a) a.status = 'overgeslagen';
    save();
    return delay({});
  },
  leaderboard: async () => {
    const s = load();
    const players = s.users.map((u) => ({ id: u.id, name: u.name, ...stats(s, u.id) })).sort((a, b) => b.points - a.points);
    const records = s.tasks
      .filter((t) => t.active)
      .map((t) => ({
        taskId: t.id,
        name: t.name,
        icon: t.icon,
        parSeconds: t.parSeconds,
        times: s.users
          .map((u) => ({ userId: u.id, name: u.name, seconds: bestOf(s, u.id, t.id) }))
          .filter((x): x is { userId: number; name: string; seconds: number } => x.seconds != null)
          .sort((a, b) => a.seconds - b.seconds),
      }))
      .filter((r) => r.times.length)
      .sort((a, b) => a.name.localeCompare(b.name));
    return delay({ players, records });
  },
  history: async () => {
    const s = load();
    const items: HistoryItem[] = s.completions
      .filter((c) => c.userId === s.me)
      .sort((a, b) => b.id - a.id)
      .slice(0, 100)
      .map((c) => {
        const t = taskOf(s, c.taskId);
        return { id: c.id, finishedAt: c.finishedAt, durationSeconds: c.durationSeconds, base: c.base, speedBonus: c.speedBonus, assignmentBonus: c.assignmentBonus, total: c.total, name: t.name, icon: t.icon, parSeconds: t.parSeconds };
      });
    return delay(items);
  },
  pushKey: unsupported,
  subscribe: unsupported,
  unsubscribe: unsupported,
  testPush: unsupported,
  saveNotifications: async (n) => {
    const s = load();
    s.notifications = { enabled: n.enabled, days: [...new Set(n.days)].sort(), times: [...new Set(n.times)].sort() };
    save();
    return delay(s.notifications);
  },
  changePin: unsupported,
};
