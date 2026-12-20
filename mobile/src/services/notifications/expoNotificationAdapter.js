import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const ANDROID_REMINDERS_CHANNEL_ID = 'reminders_default';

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
 * Configures foreground notification presentation and ensures the default
 * Android notification channel exists. Safe to call multiple times.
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

export const expoNotificationAdapter = {
  configureForegroundHandler,
  getPermissionStatus,
  requestPermission,
  scheduleOneTime,
  cancel,
  listPending,
};
