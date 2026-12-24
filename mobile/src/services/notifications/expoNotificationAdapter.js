import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  ANDROID_CHANNEL_IDS,
  CUSTOM_SOUND_DEFINITIONS,
  NOTIFICATION_SOUND_MODES,
  resolveAndroidChannelId,
  resolveNotificationSoundValue,
} from '../../domain/notifications/sound';
import {
  cancelAndroidFullScreenAlarm,
  isFullScreenAlarmSupported,
  isNotifeeNotificationId,
  listPendingAndroidAlarms,
  scheduleAndroidFullScreenAlarm,
} from './androidAlarmAdapter';

export const ANDROID_REMINDERS_CHANNEL_ID = ANDROID_CHANNEL_IDS.DEFAULT;
export const REMINDER_CATEGORY_ID = 'REMINDER_ACTIONS';

export const NOTIFICATION_ACTION_IDS = {
  ACKNOWLEDGE: 'ACKNOWLEDGE',
  SNOOZE_15M: 'SNOOZE_15M',
  COMPLETE: 'COMPLETE',
  DEFAULT: Notifications.DEFAULT_ACTION_IDENTIFIER,
};

let foregroundPlaySound = true;
let handlerRegistered = false;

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
 * and Android notification channels for each sound/vibration mode.
 * Safe to call multiple times (e.g. when the user updates sound preferences).
 */
export async function configureForegroundHandler({ playSound = true } = {}) {
  foregroundPlaySound = Boolean(playSound);

  if (!handlerRegistered) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: foregroundPlaySound,
        shouldSetBadge: false,
      }),
    });
    handlerRegistered = true;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(
      ANDROID_CHANNEL_IDS.DEFAULT,
      {
        name: 'Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        enableVibrate: true,
        vibrationPattern: [0, 250, 250, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }
    );

    await Notifications.setNotificationChannelAsync(
      ANDROID_CHANNEL_IDS.DEFAULT_NO_VIBRATE,
      {
        name: 'Reminders (No vibration)',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        enableVibrate: false,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }
    );

    await Notifications.setNotificationChannelAsync(
      ANDROID_CHANNEL_IDS.SILENT_VIBRATE,
      {
        name: 'Reminders (Silent, vibrate)',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: null,
        enableVibrate: true,
        vibrationPattern: [0, 250, 250, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }
    );

    await Notifications.setNotificationChannelAsync(
      ANDROID_CHANNEL_IDS.SILENT,
      {
        name: 'Reminders (Silent)',
        importance: Notifications.AndroidImportance.LOW,
        sound: null,
        enableVibrate: false,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      }
    );

    for (const custom of CUSTOM_SOUND_DEFINITIONS) {
      await Notifications.setNotificationChannelAsync(custom.channelId, {
        name: `Reminders (${custom.label})`,
        importance: Notifications.AndroidImportance.HIGH,
        sound: custom.filename,
        enableVibrate: true,
        vibrationPattern: [0, 250, 250, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      });

      await Notifications.setNotificationChannelAsync(
        custom.noVibrateChannelId,
        {
          name: `Reminders (${custom.label}, no vibration)`,
          importance: Notifications.AndroidImportance.HIGH,
          sound: custom.filename,
          enableVibrate: false,
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
        }
      );
    }
  }

  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
    {
      identifier: NOTIFICATION_ACTION_IDS.ACKNOWLEDGE,
      buttonTitle: 'Acknowledge',
      options: { opensAppToForeground: false },
    },
    {
      identifier: NOTIFICATION_ACTION_IDS.SNOOZE_15M,
      buttonTitle: 'Remind in 15m',
      options: { opensAppToForeground: false },
    },
    {
      identifier: NOTIFICATION_ACTION_IDS.COMPLETE,
      buttonTitle: 'Complete',
      options: { opensAppToForeground: false },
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

export async function scheduleOneTime({
  triggerDate,
  title,
  subtitle,
  body,
  data,
  soundMode = NOTIFICATION_SOUND_MODES.DEFAULT,
  vibrate = true,
  showActions = true,
  fullScreenAlarm = false,
}) {
  if (
    Platform.OS === 'android' &&
    fullScreenAlarm &&
    isFullScreenAlarmSupported()
  ) {
    return scheduleAndroidFullScreenAlarm({
      triggerDate,
      title,
      body,
      data,
      soundMode,
      vibrate,
      showActions,
      actionIds: NOTIFICATION_ACTION_IDS,
    });
  }

  const channelId = resolveAndroidChannelId({ soundMode, vibrate });
  const sound = resolveNotificationSoundValue({ soundMode });

  const trigger =
    Platform.OS === 'android'
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId,
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        };

  const content = {
    title,
    body,
    data,
    sound,
  };
  if (subtitle) {
    content.subtitle = subtitle;
  }
  if (showActions) {
    content.categoryIdentifier = REMINDER_CATEGORY_ID;
  }

  const deviceNotificationId = await Notifications.scheduleNotificationAsync({
    content,
    trigger,
  });

  return { deviceNotificationId };
}

export async function cancel(deviceNotificationId) {
  if (!deviceNotificationId) {
    return;
  }
  if (isNotifeeNotificationId(deviceNotificationId)) {
    await cancelAndroidFullScreenAlarm(deviceNotificationId);
    return;
  }
  await Notifications.cancelScheduledNotificationAsync(deviceNotificationId);
}

export async function dismissNotification(notificationId) {
  if (!notificationId) {
    return;
  }
  if (isNotifeeNotificationId(notificationId)) {
    await cancelAndroidFullScreenAlarm(notificationId);
    return;
  }
  await Notifications.dismissNotificationAsync(notificationId).catch(() => {});
}

export async function listPending() {
  const expoPending = await Notifications.getAllScheduledNotificationsAsync();
  if (!isFullScreenAlarmSupported()) {
    return expoPending;
  }
  const alarmPending = await listPendingAndroidAlarms().catch(() => []);
  return [...expoPending, ...alarmPending];
}

export function addReceivedListener(listener) {
  return Notifications.addNotificationReceivedListener(listener);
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
  dismissNotification,
  listPending,
  addReceivedListener,
  addResponseListener,
  getLastNotificationResponse,
  clearLastNotificationResponse,
};
