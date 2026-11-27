import type { Task } from '../types';

export async function requestNotificationPermissions(): Promise<boolean> {
  return false;
}

export async function sendPushNotification(
  _title?: string,
  _body?: string,
  _stealth?: boolean,
): Promise<void> {}
export async function setTaskReminder(_identifier: string, _task?: Task): Promise<void> {}
