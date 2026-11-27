import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { setTaskReminder } from '../services/notificationService';
import { Task } from '../types';
import { API_BASE_URL, getAuthSession } from './session';

type TaskDetails = Pick<Task, 'deadline' | 'category' | 'is_pinned' | 'date' | 'completed_at'>;
type TaskStatus = 'pending' | 'completed';
type TaskUpdate = Partial<Pick<Task, 'is_pinned' | 'completed_at'>> & { status?: TaskStatus };
type Operation =
  | { kind: 'create'; task: Task }
  | { kind: 'update'; id: number; update: TaskUpdate }
  | { kind: 'delete'; id: number };
type TaskState = { tasks: Task[]; pending: Operation[]; nextLocalId: number };
type Session = { id: number; key: string; token: string };
type TaskListener = (tasks: Task[], pending: number) => void;

interface APITask {
  id: number;
  userID: number;
  title: string;
  description?: string;
  status: Task['status'];
  dueDate: string;
  createdAt: string;
  updateAt: string;
  clientId?: string;
  details?: TaskDetails;
}

const listeners = new Map<string, Set<TaskListener>>();
const syncing = new Map<string, Promise<void>>();
let storage: Promise<unknown> = Promise.resolve();

function withStorage<T>(work: () => Promise<T>): Promise<T> {
  const result = storage.then(work);
  storage = result.catch(() => undefined);
  return result;
}

async function session(): Promise<Session | null> {
  const { token, user } = await getAuthSession();
  if (!token || !user) return null;
  return { id: user.id, token, key: `subly:tasks:${API_BASE_URL || 'same-origin'}:${user.id}` };
}

async function readState(key: string): Promise<TaskState> {
  const state = await AsyncStorage.getItem(key);
  return state ? JSON.parse(state) : { tasks: [], pending: [], nextLocalId: -1 };
}

async function saveState(key: string, state: TaskState) {
  await AsyncStorage.setItem(key, JSON.stringify(state));
  for (const listener of listeners.get(key) ?? []) {
    listener(state.tasks, state.pending.length);
  }
}

export function localDate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseTask(task: APITask): Task {
  return {
    id: task.id,
    user_id: task.userID,
    title: task.title,
    description: task.description,
    status: task.status,
    client_id: task.clientId,
    created_at: task.createdAt,
    date: task.details?.date || (task.dueDate.startsWith('0001') ? task.createdAt : task.dueDate).slice(0, 10),
    deadline: task.details?.deadline,
    category: task.details?.category,
    is_pinned: task.details?.is_pinned,
    completed_at: task.status === 'completed'
      ? task.details?.completed_at || task.updateAt.slice(0, 10)
      : undefined,
  };
}

async function request(owner: Session, path: string, method = 'GET', body?: unknown) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${owner.token}`, 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function upload(owner: Session, operation: Operation): Promise<number | undefined> {
  if (operation.kind === 'create') {
    const { title, client_id, date, deadline, category, is_pinned } = operation.task;
    const response = await request(owner, '/tasks', 'POST', {
      userID: owner.id,
      title,
      clientId: client_id,
      details: { date, deadline, category, is_pinned },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { id } = await response.json() as { id: number };
    if (!(id > 0)) throw new Error('Сервер не вернул идентификатор задачи.');
    return id;
  }

  const path = `/tasks/${operation.id}`;
  const response = operation.kind === 'delete'
    ? await request(owner, `${path}?user_id=${owner.id}`, 'DELETE')
    : await request(owner, `${path}/status`, 'PATCH', { userid: owner.id, ...operation.update });
  if (!response.ok && response.status !== 404) throw new Error(`HTTP ${response.status}`);
}

async function performSync(owner: Session) {
  for (;;) {
    const current = await session();
    if (current?.key !== owner.key || current.token !== owner.token) return;
    const { pending: [operation] } = await withStorage(() => readState(owner.key));
    if (!operation) break;
    const serverID = await upload(owner, operation);
    await withStorage(async () => {
      const state = await readState(owner.key);
      state.pending.shift();
      if (operation.kind === 'create' && serverID !== undefined) {
        const localID = operation.task.id;
        state.tasks = state.tasks.map((task) => task.id === localID ? { ...task, id: serverID } : task);
        state.pending = state.pending.map((item) =>
          item.kind !== 'create' && item.id === localID ? { ...item, id: serverID } : item);
      }
      await saveState(owner.key, state);
    });
  }

  const response = await request(owner, `/tasks?user_id=${owner.id}`);
  if (!response.ok) return;
  const tasks = (await response.json() as APITask[]).map(parseTask);
  await withStorage(async () => {
    const state = await readState(owner.key);
    if (state.pending.length === 0) await saveState(owner.key, { ...state, tasks });
  });
}

export async function syncTasks(): Promise<void> {
  const owner = await session();
  if (!owner) return;
  const running = syncing.get(owner.key);
  if (running) return running;
  const run = performSync(owner).catch(() => undefined).finally(() => syncing.delete(owner.key));
  syncing.set(owner.key, run);
  return run;
}

export async function fetchTasks(): Promise<Task[]> {
  const owner = await session();
  if (!owner) return [];
  const { tasks } = await withStorage(() => readState(owner.key));
  void syncTasks();
  return tasks;
}

export function subscribeToTasks(listener: TaskListener): () => void {
  let active = true;
  let subscriptions: Set<TaskListener> | undefined;
  void session().then(async (owner) => {
    if (!owner || !active) return;
    subscriptions = listeners.get(owner.key) ?? new Set();
    listeners.set(owner.key, subscriptions);
    subscriptions.add(listener);
    await withStorage(async () => {
      const state = await readState(owner.key);
      if (active) listener(state.tasks, state.pending.length);
    });
    void syncTasks();
  }).catch(() => undefined);
  return () => {
    active = false;
    subscriptions?.delete(listener);
  };
}

async function requireSession(): Promise<Session> {
  const owner = await session();
  if (!owner) throw new Error('Войди в аккаунт, чтобы сохранять задачи.');
  return owner;
}

function sameTask(left: Task, right: Task): boolean {
  return right.client_id ? left.client_id === right.client_id : left.id === right.id;
}

async function saveReminder(owner: Session, task: Task, cancel = false) {
  const identifier = `${owner.key}:${task.client_id ?? task.id}`;
  await setTaskReminder(identifier, cancel ? undefined : task).catch(() => undefined);
}

export async function createTask(title: string, options: TaskDetails): Promise<Task> {
  if (!title.trim() || Array.from(title).length > 255) throw new Error('Название задачи должно содержать от 1 до 255 символов.');
  const owner = await requireSession();
  const saved = await withStorage(async () => {
    const state = await readState(owner.key);
    const task: Task = {
      ...options,
      id: state.nextLocalId--,
      client_id: Platform.OS === 'web' && !globalThis.isSecureContext
        ? webLocalID()
        : randomUUID(),
      user_id: owner.id,
      title: title.trim(),
      status: 'pending',
      date: options.date || localDate(),
    };
    state.tasks.unshift(task);
    state.pending.push({ kind: 'create', task });
    await saveState(owner.key, state);
    await saveReminder(owner, task);
    return task;
  });
  void syncTasks();
  return saved;
}

function webLocalID(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function modifyTask(task: Task, update?: TaskUpdate) {
  const owner = await requireSession();
  await withStorage(async () => {
    const state = await readState(owner.key);
    const index = state.tasks.findIndex((item) => sameTask(item, task));
    if (index === -1) return;
    const saved = state.tasks[index];
    if (update) {
      const updated = { ...saved, ...update };
      state.tasks[index] = updated;
      state.pending.push({ kind: 'update', id: saved.id, update });
      await saveState(owner.key, state);
      if (update.status) await saveReminder(owner, updated);
    } else {
      state.tasks.splice(index, 1);
      state.pending.push({ kind: 'delete', id: saved.id });
      await saveState(owner.key, state);
      await saveReminder(owner, saved, true);
    }
  });
  void syncTasks();
}

export function updateTaskStatus(task: Task, status: TaskStatus): Promise<void> {
  return modifyTask(task, { status, completed_at: status === 'completed' ? localDate() : undefined });
}

export function updateTaskPin(task: Task, pinned: boolean): Promise<void> {
  return modifyTask(task, { is_pinned: pinned });
}

export function deleteTask(task: Task): Promise<void> {
  return modifyTask(task);
}
