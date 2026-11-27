import { Platform } from 'react-native';
import { ScheduleSlot, ProposedChange, AuthResponse } from '../types';
import { API_BASE_URL, getAuthHeaders, getAuthSession, setAuthSession } from './session';

export { API_BASE_URL, getAuthSession, clearAuthSession } from './session';
export { createTask, deleteTask, fetchTasks, subscribeToTasks, syncTasks, updateTaskPin, updateTaskStatus } from './tasks';

const isWeb = Platform.OS === 'web';

export async function sendVerificationCode(email: string): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/send-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Ошибка отправки кода');
  }
  return await res.json();
}

export async function registerUser(req: {
  email: string;
  code: string;
  username: string;
  group_name: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Ошибка регистрации');
  }
  const data: AuthResponse = await res.json();
  await setAuthSession(data.token, data.user);
  return data;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Неверный email или пароль');
  }
  const data: AuthResponse = await res.json();
  await setAuthSession(data.token, data.user);
  return data;
}

const fullWeekSchedule: Record<number, ScheduleSlot[]> = {
  1: [
    {
      id: 201,
      day_of_week: 1,
      order_num: 1,
      subject: 'Архитектура ЭВМ',
      teacher: 'Смирнов В.П.',
      room: 'ауд. 215',
      start_time: '08:30',
      end_time: '10:00',
    },
    {
      id: 202,
      day_of_week: 1,
      order_num: 2,
      subject: 'Высшая математика',
      teacher: 'Иванов А.А.',
      room: 'ауд. 402',
      start_time: '10:15',
      end_time: '11:45',
    },
    {
      id: 203,
      day_of_week: 1,
      order_num: 3,
      subject: 'Программирование на Go',
      teacher: 'Николаев А.Б.',
      room: 'ауд. 308',
      start_time: '12:00',
      end_time: '13:30',
    },
  ],
  2: [
    {
      id: 204,
      day_of_week: 2,
      order_num: 1,
      subject: 'Физика',
      teacher: 'Волкова И.Г.',
      room: 'ауд. 102',
      start_time: '08:30',
      end_time: '10:00',
    },
    {
      id: 205,
      day_of_week: 2,
      order_num: 2,
      subject: 'Базы данных',
      teacher: 'Кузнецов Д.М.',
      room: 'ауд. 37',
      start_time: '10:15',
      end_time: '11:45',
    },
    {
      id: 206,
      day_of_week: 2,
      order_num: 3,
      subject: 'Английский язык',
      teacher: 'Попова Е.С.',
      room: 'ауд. 108',
      start_time: '12:00',
      end_time: '13:30',
    },
  ],
  3: [
    {
      id: 101,
      day_of_week: 3,
      order_num: 1,
      subject: 'Высшая математика',
      teacher: 'Иванов А.А.',
      room: 'ауд. 402',
      start_time: '08:30',
      end_time: '10:00',
      status: 'past',
    },
    {
      id: 102,
      day_of_week: 3,
      order_num: 2,
      subject: 'Архитектура ЭВМ',
      teacher: 'Смирнов В.П.',
      room: 'ауд. 215',
      start_time: '10:15',
      end_time: '11:45',
      status: 'active',
    },
    {
      id: 103,
      day_of_week: 3,
      order_num: 3,
      subject: 'Базы данных',
      teacher: 'Кузнецов Д.М.',
      room: 'ауд. 37 (корпус Б)',
      start_time: '12:00',
      end_time: '13:30',
      is_replacement: true,
      status: 'upcoming',
    },
    {
      id: 104,
      day_of_week: 3,
      order_num: 4,
      subject: 'Английский язык',
      teacher: 'Попова Е.С.',
      room: 'ауд. 108',
      start_time: '13:45',
      end_time: '15:15',
      status: 'upcoming',
    },
  ],
  4: [
    {
      id: 207,
      day_of_week: 4,
      order_num: 1,
      subject: 'Операционные системы',
      teacher: 'Орлов К.С.',
      room: 'ауд. 304',
      start_time: '08:30',
      end_time: '10:00',
    },
    {
      id: 208,
      day_of_week: 4,
      order_num: 2,
      subject: 'Дискретная математика',
      teacher: 'Иванов А.А.',
      room: 'ауд. 405',
      start_time: '10:15',
      end_time: '11:45',
    },
    {
      id: 209,
      day_of_week: 4,
      order_num: 3,
      subject: 'Физкультура',
      teacher: 'Сидоров Н.А.',
      room: 'Спортзал',
      start_time: '12:00',
      end_time: '13:30',
    },
  ],
  5: [
    {
      id: 210,
      day_of_week: 5,
      order_num: 1,
      subject: 'Программирование на Go',
      teacher: 'Николаев А.Б.',
      room: 'ауд. 308',
      start_time: '10:15',
      end_time: '11:45',
    },
    {
      id: 211,
      day_of_week: 5,
      order_num: 2,
      subject: 'Компьютерные сети',
      teacher: 'Морозов А.В.',
      room: 'ауд. 212',
      start_time: '12:00',
      end_time: '13:30',
    },
    {
      id: 212,
      day_of_week: 5,
      order_num: 3,
      subject: 'Лабораторный практикум',
      teacher: 'Николаев А.Б.',
      room: 'ауд. 308',
      start_time: '13:45',
      end_time: '15:15',
    },
  ],
  6: [
    {
      id: 213,
      day_of_week: 6,
      order_num: 1,
      subject: 'История России',
      teacher: 'Павлов В.И.',
      room: 'ауд. 110',
      start_time: '09:00',
      end_time: '10:30',
    },
    {
      id: 214,
      day_of_week: 6,
      order_num: 2,
      subject: 'Философия',
      teacher: 'Семенова О.Н.',
      room: 'ауд. 110',
      start_time: '10:45',
      end_time: '12:15',
    },
  ],
};

const initialMockChanges: ProposedChange[] = [
  {
    id: 6,
    user_id: 1,
    group_name: 'ИТ-31',
    raw_text: 'Замены на 11.11:\nГруппа: ИТ-31\n3 пара: Базы данных, ауд. 37 (корпус Б)',
    proposed_action: 'add_slot',
    status: 'pending',
    created_at: '2026-11-11 10:00',
  },
];

export async function fetchSchedule(dayOfWeek: number = 3, date = new Date()): Promise<ScheduleSlot[]> {
  const fallback = isWeb ? [] : fullWeekSchedule[dayOfWeek] || [];
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((thursday.getTime() - yearStart) / 86400000 + 1) / 7);
  const parity = week % 2 === 0 ? 'even' : 'odd';
  try {
    const { user } = await getAuthSession();
    const headers = await getAuthHeaders();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const response = await fetch(`${API_BASE_URL}/schedule/today?day_of_week=${dayOfWeek || 7}&user_id=${user?.id ?? 1}&parity=${parity}`, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    return Array.isArray(data) && data.length > 0 ? data
      .filter((slot) => !slot.isCancelled)
      .map((slot, index) => ({
        id: slot.id,
        day_of_week: slot.dayOfWeek,
        order_num: index + 1,
        subject: slot.subject,
        teacher: slot.teacher,
        room: slot.room,
        start_time: slot.startTime,
        end_time: slot.endTime,
      })) : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchPendingChanges(userId?: number): Promise<ProposedChange[]> {
  const fallback = isWeb ? [] : initialMockChanges;
  try {
    const { user } = await getAuthSession();
    const headers = await getAuthHeaders();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const response = await fetch(`${API_BASE_URL}/changes/pending?user_id=${userId ?? user?.id ?? 1}`, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    return Array.isArray(data) && data.length > 0 ? data.map((change) => ({
      id: change.id,
      user_id: change.userID,
      group_name: user?.group_name ?? '',
      raw_text: change.rawText,
      proposed_action: change.changeAction,
      status: change.changeStatus,
      created_at: change.createdAdd,
    })) : fallback;
  } catch {
    return fallback;
  }
}

export async function reviewChange(id: number, status: 'approved' | 'rejected'): Promise<void> {
  try {
    const { user } = await getAuthSession();
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/changes/${id}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ pending: status, userID: user?.id ?? 1 }),
    });
  } catch {
    console.log('Review offline fallback');
  }
}

