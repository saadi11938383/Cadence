import {Capacitor} from '@capacitor/core';
import {Haptics, ImpactStyle} from '@capacitor/haptics';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import {BuiltInSoundId, Habit, SoundId} from '../types/habit';
import {generateUpcomingTriggerTimes} from './schedule';
import {SOUND_OPTIONS} from './soundEngine';

const SOUND_TO_RAW_FILE: Record<BuiltInSoundId, string> = {
  dewdrop: 'dewdrop.wav',
  'soft-bell': 'soft_bell.wav',
  marimba: 'marimba.wav',
  'zen-gong': 'zen_gong.wav',
  'crisp-chime': 'crisp_chime.wav',
  'double-tap': 'double_tap.wav',
};

const CHANNEL_PREFIX = 'cadence_v1_';

function resolveBuiltInSoundId(soundId: SoundId): BuiltInSoundId {
  if (soundId in SOUND_TO_RAW_FILE) {
    return soundId as BuiltInSoundId;
  }
  return 'dewdrop';
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

function getChannelId(soundId: SoundId): string {
  const safeId = resolveBuiltInSoundId(soundId);
  return `${CHANNEL_PREFIX}${safeId.replace(/-/g, '_')}`;
}

function getRawSoundFile(soundId: SoundId): string {
  return SOUND_TO_RAW_FILE[resolveBuiltInSoundId(soundId)];
}

function deterministicNotificationId(habitIndex: number, slotIndex: number): number {
  return 10000 + habitIndex * 100 + slotIndex;
}

let channelsInitialized = false;

export async function initNativeNotifications(
  onHabitTapped?: (habitId: string) => void
): Promise<boolean> {
  if (!isNativeApp()) return false;

  try {
    const perms = await LocalNotifications.checkPermissions();
    let granted = perms.display === 'granted';
    if (!granted) {
      const requested = await LocalNotifications.requestPermissions();
      granted = requested.display === 'granted';
    }

    if (isNativeAndroid() && !channelsInitialized) {
      for (const option of SOUND_OPTIONS) {
        await LocalNotifications.createChannel({
          id: getChannelId(option.id),
          name: `Cadence · ${option.name}`,
          description: option.description,
          importance: 5, // MAX importance so alerts chime even when screen locked / offline
          visibility: 1, // PUBLIC on lock screen
          sound: SOUND_TO_RAW_FILE[option.id],
          vibration: true,
          lights: true,
          lightColor: '#A8DAB5',
        });
      }
      channelsInitialized = true;
    }

    if (onHabitTapped) {
      await LocalNotifications.removeAllListeners();
      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const habitId = event.notification.extra?.habitId as string | undefined;
        if (habitId) {
          onHabitTapped(habitId);
        }
      });
    }

    return granted;
  } catch {
    return false;
  }
}

export async function syncNativeHabitAlarms(
  habits: Habit[],
  notificationsEnabled: boolean
): Promise<number> {
  if (!isNativeApp()) return 0;

  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({id: n.id})),
      });
    }

    if (!notificationsEnabled) return 0;

    const enabledHabits = habits.filter((h) => h.isEnabled);
    if (enabledHabits.length === 0) return 0;

    const nowMs = Date.now();
    const maxPerHabit = Math.max(4, Math.min(18, Math.floor(60 / enabledHabits.length)));
    const scheduled: LocalNotificationSchema[] = [];

    enabledHabits.forEach((habit, habitIdx) => {
      const firstAnchor =
        habit.nextTriggerAt && habit.nextTriggerAt > nowMs + 1500
          ? habit.nextTriggerAt
          : nowMs + habit.intervalSeconds * 1000;

      const timestamps = generateUpcomingTriggerTimes(
        habit.intervalSeconds,
        habit.schedule,
        firstAnchor,
        maxPerHabit
      );

      timestamps.forEach((ts, slotIdx) => {
        if (ts <= nowMs + 1000) return;
        scheduled.push({
          id: deterministicNotificationId(habitIdx, slotIdx),
          title: habit.name,
          body: habit.cue || 'Time for your scheduled habit check-in.',
          channelId: isNativeAndroid() ? getChannelId(habit.soundId) : undefined,
          sound: getRawSoundFile(habit.soundId),
          schedule: {
            at: new Date(ts),
            allowWhileIdle: true,
          },
          extra: {
            habitId: habit.id,
          },
        });
      });
    });

    if (scheduled.length > 0) {
      await LocalNotifications.schedule({notifications: scheduled});
    }
    return scheduled.length;
  } catch {
    return 0;
  }
}

export async function triggerNativeHaptics(enabled: boolean): Promise<void> {
  if (!enabled || !isNativeApp()) return;
  try {
    await Haptics.impact({style: ImpactStyle.Medium});
  } catch {
    // Ignore unsupported haptic hardware
  }
}

export async function sendNativeTestNotification(soundId: SoundId): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await initNativeNotifications();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 99999,
          title: 'Cadence Offline Ring Test',
          body: 'Your Android offline alarm and custom chime are ready.',
          channelId: isNativeAndroid() ? getChannelId(soundId) : undefined,
          sound: getRawSoundFile(soundId),
          schedule: {
            at: new Date(Date.now() + 1500),
            allowWhileIdle: true,
          },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
