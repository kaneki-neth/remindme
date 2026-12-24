import { NativeModules, Platform } from 'react-native';
import {
  getCustomSoundDefinition,
  NOTIFICATION_SOUND_MODES,
} from '../../domain/notifications/sound';

export const NOTIFEE_ID_PREFIX = 'notifee:';

let cachedNotifee = undefined;

function loadNotifee() {
  if (cachedNotifee !== undefined) {
    return cachedNotifee;
  }
  if (Platform.OS !== 'android' || !NativeModules?.NotifeeApiModule) {
    cachedNotifee = null;
    return null;
  }
  try {
    // Lazy require so Expo Go and Jest environments without native Notifee never crash.
    const mod = require('@notifee/react-native');
    const instance = mod?.default ?? mod;
    if (instance && typeof instance.createTriggerNotification === 'function') {
      cachedNotifee = {
        notifee: instance,
        AndroidCategory: mod.AndroidCategory,
        AndroidImportance: mod.AndroidImportance,
        AndroidVisibility: mod.AndroidVisibility,
        EventType: mod.EventType,
        TriggerType: mod.TriggerType,
      };
      return cachedNotifee;
    }
  } catch {
    // Native Notifee module is unavailable (e.g. Expo Go).
  }
  cachedNotifee = null;
  return null;
}

export function isFullScreenAlarmSupported() {
  return Platform.OS === 'android' && Boolean(loadNotifee());
}

export function isNotifeeNotificationId(deviceNotificationId) {
  return (
    typeof deviceNotificationId === 'string' &&
    deviceNotificationId.startsWith(NOTIFEE_ID_PREFIX)
  );
}

export function stripNotifeePrefix(deviceNotificationId) {
  return isNotifeeNotificationId(deviceNotificationId)
    ? deviceNotificationId.slice(NOTIFEE_ID_PREFIX.length)
    : deviceNotificationId;
}

function resolveAlarmChannelSpec({ soundMode, vibrate }) {
  const custom = getCustomSoundDefinition(soundMode);
  const isSilent = soundMode === NOTIFICATION_SOUND_MODES.SILENT;
  const suffix = vibrate ? '' : '_nv';

  if (isSilent) {
    return {
      id: `reminders_alarm_silent${suffix}`,
      name: vibrate ? 'Reminder Alarms (Silent, vibrate)' : 'Reminder Alarms (Silent)',
      sound: undefined,
      vibrate: Boolean(vibrate),
    };
  }
  if (custom) {
    // Notifee on Android expects the raw resource name without the .wav extension.
    const rawName = custom.filename.replace(/\.wav$/i, '');
    return {
      id: `reminders_alarm_${custom.value}${suffix}`,
      name: `Reminder Alarms (${custom.label})`,
      sound: rawName,
      vibrate: Boolean(vibrate),
    };
  }
  return {
    id: `reminders_alarm_default${suffix}`,
    name: vibrate ? 'Reminder Alarms' : 'Reminder Alarms (No vibration)',
    sound: 'default',
    vibrate: Boolean(vibrate),
  };
}

export async function scheduleAndroidFullScreenAlarm({
  triggerDate,
  title,
  body,
  data = {},
  soundMode = NOTIFICATION_SOUND_MODES.DEFAULT,
  vibrate = true,
  showActions = true,
  actionIds = {},
}) {
  const loaded = loadNotifee();
  if (!loaded) {
    throw new Error('Android full-screen alarm module is not available in this runtime.');
  }

  const {
    notifee,
    AndroidCategory,
    AndroidImportance,
    AndroidVisibility,
    TriggerType,
  } = loaded;

  const channelSpec = resolveAlarmChannelSpec({ soundMode, vibrate });
  const channelId = await notifee.createChannel({
    id: channelSpec.id,
    name: channelSpec.name,
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PRIVATE,
    vibration: channelSpec.vibrate,
    ...(channelSpec.sound ? { sound: channelSpec.sound } : {}),
  });

  const actions = showActions
    ? [
        {
          title: 'Acknowledge',
          pressAction: { id: actionIds.ACKNOWLEDGE ?? 'ACKNOWLEDGE' },
        },
        {
          title: 'Remind in 15m',
          pressAction: { id: actionIds.SNOOZE_15M ?? 'SNOOZE_15M' },
        },
        {
          title: 'Complete',
          pressAction: { id: actionIds.COMPLETE ?? 'COMPLETE' },
        },
      ]
    : undefined;

  const stringData = Object.fromEntries(
    Object.entries({ ...data, fullScreenAlarm: 'true' })
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => [k, String(v)])
  );

  const rawId = await notifee.createTriggerNotification(
    {
      title,
      body,
      data: stringData,
      android: {
        channelId,
        category: AndroidCategory.ALARM,
        importance: AndroidImportance.HIGH,
        loopSound: soundMode !== NOTIFICATION_SOUND_MODES.SILENT,
        pressAction: { id: 'default', launchActivity: 'default' },
        fullScreenAction: { id: 'default', launchActivity: 'default' },
        actions,
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: triggerDate.getTime(),
      alarmManager: { allowWhileIdle: true },
    }
  );

  return { deviceNotificationId: `${NOTIFEE_ID_PREFIX}${rawId}` };
}

export async function cancelAndroidFullScreenAlarm(deviceNotificationId) {
  const loaded = loadNotifee();
  if (!loaded || !deviceNotificationId) {
    return;
  }
  const rawId = stripNotifeePrefix(deviceNotificationId);
  await loaded.notifee.cancelTriggerNotification(rawId);
  await loaded.notifee.cancelDisplayedNotification(rawId).catch(() => {});
}

export async function listPendingAndroidAlarms() {
  const loaded = loadNotifee();
  if (!loaded) {
    return [];
  }
  return loaded.notifee.getTriggerNotifications();
}

export async function getInitialAndroidAlarmNotification() {
  const loaded = loadNotifee();
  if (!loaded) {
    return null;
  }
  return loaded.notifee.getInitialNotification();
}

export async function dismissAndroidDisplayedNotification(notificationId) {
  const loaded = loadNotifee();
  if (!loaded || !notificationId) {
    return;
  }
  const rawId = stripNotifeePrefix(notificationId);
  await loaded.notifee.cancelDisplayedNotification(rawId).catch(() => {});
}

export function subscribeAndroidAlarmEvents(onAlarmEvent) {
  const loaded = loadNotifee();
  if (!loaded) {
    return () => {};
  }
  const { notifee, EventType } = loaded;

  const handleDetail = async ({ type, detail }) => {
    if (
      type === EventType.PRESS ||
      type === EventType.ACTION_PRESS ||
      type === EventType.DELIVERED
    ) {
      const actionId = detail?.pressAction?.id ?? 'default';
      const notificationId = detail?.notification?.id ?? null;
      await onAlarmEvent({
        eventType: type,
        actionId,
        reminderId: detail?.notification?.data?.reminderId ?? null,
        notificationId,
      });
      if (type === EventType.ACTION_PRESS && notificationId) {
        await notifee.cancelDisplayedNotification(notificationId).catch(() => {});
      }
    }
  };

  notifee.onBackgroundEvent(handleDetail);
  return notifee.onForegroundEvent(handleDetail);
}
