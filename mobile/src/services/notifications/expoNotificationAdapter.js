import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const ANDROID_REMINDERS_CHANNEL_ID = 'reminders_default';
export const REMINDER_CATEGORY_ID = 'REMINDER_ACTIONS';

export const NOTIFICATION_ACTION_IDS = {
  ACKNOWLEDGE: 'ACKNOWLEDGE',
  SNOOZE_15M: 'SNOOZE_15M',
  COMPLETE: 'COMPLETE',
  DEFAULT: Notifications.DEFAULT_ACTION_IDENTIFIER,
};

let configured = false;

function normalizePermission(response) {
  const status = response?.status ?? 'undetermined';
  return {
    status,
    granted: status === 'granted',
    canAskAgain: Boolean(response?.canAskAgain ?? true),
  };
}

/**
 * Configures foreground notification presentation, interactive action categories,
 * and the default Android notification channel. Safe to call multiple times.
 */
export async function configureForegroundHandler() {
  if (!configured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    configured = true;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_REMINDERS_CHANNEL_ID, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  }

  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
    {
      identifier: NOTIFICATION_ACTION_IDS.ACKNOWLEDGE,
      buttonTitle: 'Acknowledge',
      options: { opensAppToForeground: true },
    },
    {
      identifier: NOTIFICATION_ACTION_IDS.SNOOZE_15M,
      buttonTitle: 'Snooze 15m',
      options: { opensAppToForeground: true },
    },
    {
      identifier: NOTIFICATION_ACTION_IDS.COMPLETE,
      buttonTitle: 'Complete',
      options: { opensAppToForeground: true },
    },
  ]);
}

export async function getPermissionStatus() {
  const response = await Notifications.getPermissionsAsync();
  return normalizePermission(response);
}

export async function requestPermission() {
  const response = await Notifications.requestPermissionsAsync();
  return normalizePermission(response);
}

export async function scheduleOneTime({ triggerDate, title, body, data }) {
  const trigger =
    Platform.OS === 'android'
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: ANDROID_REMINDERS_CHANNEL_ID,
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        };

  const deviceNotificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
      sound: true,
      categoryIdentifier: REMINDER_CATEGORY_ID,
    },
    trigger,
  });

  return { deviceNotificationId };
}

export async function cancel(deviceNotificationId) {
  if (!deviceNotificationId) {
    return;
  }
  await Notifications.cancelScheduledNotificationAsync(deviceNotificationId);
}

export async function listPending() {
  return Notifications.getAllScheduledNotificationsAsync();
}

export function addResponseListener(listener) {
  return Notifications.addNotificationResponseReceivedListener(listener);
}

export function getLastNotificationResponse() {
  return Notifications.getLastNotificationResponse();
}

export function clearLastNotificationResponse() {
  Notifications.clearLastNotificationResponse();
}

export const expoNotificationAdapter = {
  configureForegroundHandler,
  getPermissionStatus,
  requestPermission,
  scheduleOneTime,
  cancel,
  listPending,
  addResponseListener,
  getLastNotificationResponse,
  clearLastNotificationResponse,
};
