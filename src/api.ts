import { demoApi } from './demo';

export type Rank = {
  tier: string;
  tierName: string;
  tierIndex: number;
  division: string;
  divisionIndex: number;
  label: string;
  color: string;
  points: number;
  progress: number;
  toNext: number;
  nextLabel: string | null;
};

export type Stats = {
  points: number;
  rank: Rank;
  done: number;
  speedBonus: number;
  tempo: number | null;
  timedCount: number;
  weekPoints: number;
  weekDone: number;
  streak: number;
};

export type Task = {
  id: number;
  name: string;
  icon: string;
  points: number;
  timed: boolean;
  parSeconds: number | null;
};

export type TaskWithStats = Task & {
  myBest: number | null;
  record: { name: string; seconds: number } | null;
  myCount: number;
};

export type Assignment = { id: number; source: 'melding' | 'zelf'; createdAt: string; task: Task };

export type Run = { taskId: number; assignmentId: number | null; startedAt: string; task: Task; best: number | null };

export type Me = {
  id: number;
  name: string;
  stats: Stats;
  run: Run | null;
  assignment: Assignment | null;
  notifications: { enabled: boolean; days: number[]; times: string[] };
};

export type Result = {
  completionId: number;
  task: { id: number; name: string; icon: string };
  durationSeconds: number | null;
  parSeconds: number | null;
  score: { base: number; speedBonus: number; assignmentBonus: number; total: number };
  newRecord: boolean;
  previousBest: number | null;
  rankBefore: Rank;
  rankAfter: Rank;
  promoted: boolean;
};

export type Player = Stats & { id: number; name: string };
export type Leaderboard = {
  players: Player[];
  records: { taskId: number; name: string; icon: string; parSeconds: number | null; times: { userId: number; name: string; seconds: number }[] }[];
};

export type HistoryItem = {
  id: number;
  finishedAt: string;
  durationSeconds: number | null;
  base: number;
  speedBonus: number;
  assignmentBonus: number;
  total: number;
  name: string;
  icon: string;
  parSeconds: number | null;
};

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Er ging iets mis. Controleer of de server draait.', res.status);
  return data as T;
}

const realApi = {
  users: () => request<{ id: number; name: string }[]>('GET', '/api/users'),
  register: (name: string, pin: string) => request('POST', '/api/register', { name, pin }),
  login: (userId: number, pin: string) => request('POST', '/api/login', { userId, pin }),
  logout: () => request('POST', '/api/logout'),
  me: () => request<Me>('GET', '/api/me'),
  tasks: () => request<TaskWithStats[]>('GET', '/api/tasks'),
  createTask: (t: Omit<Task, 'id'>) => request<Task>('POST', '/api/tasks', t),
  updateTask: (id: number, t: Omit<Task, 'id'>) => request<Task>('PUT', `/api/tasks/${id}`, t),
  deleteTask: (id: number) => request('DELETE', `/api/tasks/${id}`),
  startRun: (taskId: number, assignmentId?: number | null) => request<Run>('POST', '/api/runs/start', { taskId, assignmentId }),
  finishRun: () => request<Result>('POST', '/api/runs/finish'),
  cancelRun: () => request('POST', '/api/runs/cancel'),
  complete: (taskId: number, assignmentId?: number | null) => request<Result>('POST', '/api/complete', { taskId, assignmentId }),
  newAssignment: () => request<Assignment>('POST', '/api/assignments/new'),
  skipAssignment: (id: number) => request('POST', `/api/assignments/${id}/skip`),
  leaderboard: () => request<Leaderboard>('GET', '/api/leaderboard'),
  history: () => request<HistoryItem[]>('GET', '/api/history'),
  pushKey: () => request<{ key: string }>('GET', '/api/push/key'),
  subscribe: (subscription: PushSubscriptionJSON) => request('POST', '/api/push/subscribe', { subscription }),
  unsubscribe: (endpoint: string) => request('POST', '/api/push/unsubscribe', { endpoint }),
  testPush: () => request<{ sent: number }>('POST', '/api/push/test'),
  saveNotifications: (s: Me['notifications']) => request<Me['notifications']>('PUT', '/api/settings/notifications', s),
  changePin: (current: string, next: string) => request('PUT', '/api/settings/pin', { current, next }),
};

export type Api = typeof realApi;

/** In de demo-build (VITE_DEMO=1) draait alles in de browser, zonder server. */
export const IS_DEMO = !!import.meta.env.VITE_DEMO;
export const api: Api = IS_DEMO ? demoApi : realApi;
