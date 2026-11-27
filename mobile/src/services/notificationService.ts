import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { Task } from '../types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

export async function sendPushNotification(
  title: string = 'Subly',
  body: string = 'Есть изменения',
  stealth: boolean = true
): Promise<void> {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: stealth ? 'Subly' : `⚡ Subly | ${title}`,
        body: stealth ? 'Есть изменения' : body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: null,
    });
  } catch {
    console.log('Notification trigger fallback');
  }
}

export async function setTaskReminder(identifier: string, task?: Task): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(identifier);
  if (!task?.date || !task.deadline || task.status === 'completed') return;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(task.deadline)) return;
  const deadline = new Date(`${task.date}T${task.deadline}:00`);
  if (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now()) return;
  if (!(await requestNotificationPermissions())) return;

  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title: 'Subly', body: task.title, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: deadline },
  });
}
