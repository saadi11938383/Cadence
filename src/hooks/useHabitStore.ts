import {useCallback, useEffect, useRef, useState} from 'react';
import {DEFAULT_HABITS} from '../data/presets';
import {
  ActiveRingItem,
  AppPreferences,
  CompletionLog,
  CustomSound,
  CustomSoundId,
  Habit,
  PresetTemplate,
} from '../types/habit';
import {
  deleteCustomSoundBlob,
  readAudioDuration,
  saveCustomSoundBlob,
} from '../utils/customSoundStore';
import {
  initNativeNotifications,
  isNativeApp,
  syncNativeHabitAlarms,
  triggerNativeHaptics,
} from '../utils/nativeAndroid';
import {getDateKey, isWithinActiveWindow} from '../utils/schedule';
import {
  playCompletionChime,
  playRingtone,
  sendBrowserNotification,
  stopActiveCustomAudio,
  triggerVibration,
  unlockAudioEngine,
} from '../utils/soundEngine';
import {useWakeLock} from './useWakeLock';

const STORAGE_KEYS = {
  habits: 'cadence_habits_v1',
  logs: 'cadence_logs_v1',
  prefs: 'cadence_prefs_v1',
  customSounds: 'cadence_custom_sounds_v1',
};

const MAX_CUSTOM_SOUND_BYTES = 5 * 1024 * 1024; // 5 MB

const DEFAULT_PREFS: AppPreferences = {
  masterVolume: 0.8,
  vibrationEnabled: true,
  notificationsEnabled: true,
  keepScreenAwake: false,
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useHabitStore() {
  const [habits, setHabits] = useState<Habit[]>(() =>
    readStorage<Habit[]>(STORAGE_KEYS.habits, DEFAULT_HABITS)
  );
  const [logs, setLogs] = useState<CompletionLog[]>(() =>
    readStorage<CompletionLog[]>(STORAGE_KEYS.logs, [])
  );
  const [prefs, setPrefs] = useState<AppPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...readStorage<Partial<AppPreferences>>(STORAGE_KEYS.prefs, DEFAULT_PREFS),
  }));
  const [customSounds, setCustomSounds] = useState<CustomSound[]>(() =>
    readStorage<CustomSound[]>(STORAGE_KEYS.customSounds, [])
  );
  const [ringQueue, setRingQueue] = useState<ActiveRingItem[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [nativeAlarmsCount, setNativeAlarmsCount] = useState<number>(0);

  const wakeLock = useWakeLock(prefs.keepScreenAwake);

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.habits, JSON.stringify(habits));
    } catch {
      // Ignore storage quota errors
    }
  }, [habits]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs));
    } catch {
      // Ignore storage quota errors
    }
  }, [logs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customSounds, JSON.stringify(customSounds));
    } catch {
      // Ignore storage quota errors
    }
  }, [customSounds]);

  const dispatchHabitAlert = useCallback((habit: Habit) => {
    const currentPrefs = prefsRef.current;
    playRingtone(habit.soundId, currentPrefs.masterVolume);
    triggerVibration(habit.soundId, currentPrefs.vibrationEnabled);
    void triggerNativeHaptics(currentPrefs.vibrationEnabled);

    // Inside native Android APK, native scheduled LocalNotifications already handle system notifications;
    // in web/PWA mode, dispatch the browser Notification API directly.
    if (currentPrefs.notificationsEnabled && !isNativeApp()) {
      sendBrowserNotification(
        habit.name,
        habit.cue || 'Time for your scheduled habit reminder.',
        `cadence-${habit.id}`
      );
    }

    setRingQueue((prev) => {
      if (prev.some((item) => item.habitId === habit.id)) return prev;
      return [...prev, {id: generateId('ring'), habitId: habit.id, triggeredAt: Date.now()}];
    });
  }, []);

  // Initialize Capacitor native Android notifications & tap listener
  useEffect(() => {
    if (!isNativeApp()) return;
    void initNativeNotifications((tappedHabitId) => {
      setRingQueue((prev) => {
        if (prev.some((item) => item.habitId === tappedHabitId)) return prev;
        return [...prev, {id: generateId('ring'), habitId: tappedHabitId, triggeredAt: Date.now()}];
      });
    });
  }, []);

  // Sync rolling offline native Android alarms whenever habits or notification preference changes
  const scheduleSignature = habits
    .map(
      (h) =>
        `${h.id}:${h.isEnabled}:${h.intervalSeconds}:${h.soundId}:${h.nextTriggerAt ?? 'n'}:${
          h.schedule.enabled
        }:${h.schedule.startTime}:${h.schedule.endTime}:${h.schedule.daysOfWeek.join(',')}`
    )
    .join('|');

  useEffect(() => {
    if (!isNativeApp()) return;
    let active = true;
    void syncNativeHabitAlarms(habitsRef.current, prefs.notificationsEnabled).then((count) => {
      if (active) setNativeAlarmsCount(count);
    });
    return () => {
      active = false;
    };
  }, [scheduleSignature, prefs.notificationsEnabled]);

  // 1-second wall-clock scheduler heartbeat powered by an inline Web Worker
  // (avoids aggressive background-tab throttling in Chromium/mobile browsers)
  useEffect(() => {
    const tick = () => {
      const currentMs = Date.now();
      const currentDate = new Date(currentMs);
      setNowMs(currentMs);

      const triggeredHabits: Habit[] = [];

      setHabits((prevHabits) => {
        let mutated = false;
        const nextHabits = prevHabits.map((habit) => {
          if (!habit.isEnabled) {
            if (habit.nextTriggerAt !== null) {
              mutated = true;
              return {...habit, nextTriggerAt: null};
            }
            return habit;
          }

          const inWindow = isWithinActiveWindow(habit.schedule, currentDate);

          if (!inWindow) {
            if (habit.nextTriggerAt !== null) {
              mutated = true;
              return {...habit, nextTriggerAt: null};
            }
            return habit;
          }

          // Inside active window and enabled
          if (habit.nextTriggerAt === null) {
            mutated = true;
            return {
              ...habit,
              nextTriggerAt: currentMs + habit.intervalSeconds * 1000,
            };
          }

          if (currentMs >= habit.nextTriggerAt) {
            mutated = true;
            triggeredHabits.push(habit);
            return {
              ...habit,
              nextTriggerAt: currentMs + habit.intervalSeconds * 1000,
            };
          }

          return habit;
        });

        return mutated ? nextHabits : prevHabits;
      });

      if (triggeredHabits.length > 0) {
        triggeredHabits.forEach((h) => dispatchHabitAlert(h));
      }
    };

    let worker: Worker | null = null;
    let workerUrl: string | null = null;
    let fallbackIntervalId: number | null = null;

    try {
      const workerCode = `
        let timer = setInterval(() => self.postMessage('tick'), 1000);
        self.onmessage = (e) => {
          if (e.data === 'stop') clearInterval(timer);
        };
      `;
      const blob = new Blob([workerCode], {type: 'application/javascript'});
      workerUrl = URL.createObjectURL(blob);
      worker = new Worker(workerUrl);
      worker.onmessage = () => tick();
      worker.onerror = () => {
        if (fallbackIntervalId === null) {
          fallbackIntervalId = window.setInterval(tick, 1000);
        }
      };
    } catch {
      fallbackIntervalId = window.setInterval(tick, 1000);
    }

    const handleVisibilityRestore = () => {
      if (document.visibilityState === 'visible') {
        tick();
        if (isNativeApp()) {
          void syncNativeHabitAlarms(habitsRef.current, prefsRef.current.notificationsEnabled).then(
            (count) => setNativeAlarmsCount(count)
          );
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityRestore);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityRestore);
      if (worker) {
        worker.postMessage('stop');
        worker.terminate();
      }
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
      }
      if (fallbackIntervalId !== null) {
        window.clearInterval(fallbackIntervalId);
      }
    };
  }, [dispatchHabitAlert]);

  const toggleHabit = useCallback((habitId: string) => {
    unlockAudioEngine();
    const currentMs = Date.now();
    const currentDate = new Date(currentMs);
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const nextEnabled = !h.isEnabled;
        if (!nextEnabled) {
          return {...h, isEnabled: false, nextTriggerAt: null};
        }
        const inWindow = isWithinActiveWindow(h.schedule, currentDate);
        return {
          ...h,
          isEnabled: true,
          nextTriggerAt: inWindow ? currentMs + h.intervalSeconds * 1000 : null,
        };
      })
    );
  }, []);

  const saveHabit = useCallback(
    (draft: Omit<Habit, 'id' | 'createdAt' | 'nextTriggerAt'>, existingId?: string): Habit => {
      unlockAudioEngine();
      const currentMs = Date.now();
      const currentDate = new Date(currentMs);
      const inWindow = isWithinActiveWindow(draft.schedule, currentDate);
      const nextTriggerAt =
        draft.isEnabled && inWindow ? currentMs + draft.intervalSeconds * 1000 : null;

      if (existingId) {
        let updatedHabit: Habit | null = null;
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== existingId) return h;
            updatedHabit = {
              ...h,
              ...draft,
              nextTriggerAt,
            };
            return updatedHabit;
          })
        );
        return (
          updatedHabit || {
            ...draft,
            id: existingId,
            createdAt: new Date().toISOString(),
            nextTriggerAt,
          }
        );
      }

      const created: Habit = {
        ...draft,
        id: generateId('habit'),
        createdAt: new Date().toISOString(),
        nextTriggerAt,
      };
      setHabits((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const deleteHabit = useCallback((habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
    setRingQueue((prev) => prev.filter((item) => item.habitId !== habitId));
  }, []);

  const addPreset = useCallback(
    (preset: PresetTemplate, enableImmediately = true): Habit => {
      return saveHabit({
        name: preset.name,
        cue: preset.cue,
        category: preset.category,
        intervalSeconds: preset.intervalSeconds,
        actionDurationSeconds: preset.actionDurationSeconds,
        isEnabled: enableImmediately,
        schedule: {...preset.schedule, daysOfWeek: [...preset.schedule.daysOfWeek]},
        soundId: preset.soundId,
        dailyGoal: preset.dailyGoal,
      });
    },
    [saveHabit]
  );

  const logCompletion = useCallback((habitId: string, source: 'timer' | 'manual' = 'manual') => {
    const target = habitsRef.current.find((h) => h.id === habitId);
    if (!target) return;

    const now = new Date();
    const entry: CompletionLog = {
      id: generateId('log'),
      habitId: target.id,
      habitName: target.name,
      category: target.category,
      completedAt: now.toISOString(),
      dateKey: getDateKey(now),
      source,
    };

    setLogs((prev) => [entry, ...prev]);

    const nowTime = now.getTime();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId || !h.isEnabled) return h;
        const inWindow = isWithinActiveWindow(h.schedule, now);
        return {
          ...h,
          nextTriggerAt: inWindow ? nowTime + h.intervalSeconds * 1000 : null,
        };
      })
    );

    if (source === 'manual') {
      playCompletionChime(prefsRef.current.masterVolume * 0.7);
    }
  }, []);

  const deleteLog = useCallback((logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
  }, []);

  const triggerTestRing = useCallback(
    (habitId: string) => {
      unlockAudioEngine();
      const target = habitsRef.current.find((h) => h.id === habitId);
      if (!target) return;
      dispatchHabitAlert(target);
    },
    [dispatchHabitAlert]
  );

  const completeActiveRing = useCallback(
    (ringId: string, habitId: string) => {
      stopActiveCustomAudio();
      playCompletionChime(prefsRef.current.masterVolume);
      logCompletion(habitId, 'timer');
      setRingQueue((prev) => prev.filter((item) => item.id !== ringId));
    },
    [logCompletion]
  );

  const snoozeActiveRing = useCallback((ringId: string, habitId: string, snoozeMinutes = 5) => {
    stopActiveCustomAudio();
    const snoozeUntil = Date.now() + snoozeMinutes * 60 * 1000;
    setHabits((prev) =>
      prev.map((h) => (h.id === habitId && h.isEnabled ? {...h, nextTriggerAt: snoozeUntil} : h))
    );
    setRingQueue((prev) => prev.filter((item) => item.id !== ringId));
  }, []);

  const dismissActiveRing = useCallback((ringId: string, habitId: string) => {
    stopActiveCustomAudio();
    const currentMs = Date.now();
    const currentDate = new Date(currentMs);
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId || !h.isEnabled) return h;
        const inWindow = isWithinActiveWindow(h.schedule, currentDate);
        return {
          ...h,
          nextTriggerAt: inWindow ? currentMs + h.intervalSeconds * 1000 : null,
        };
      })
    );
    setRingQueue((prev) => prev.filter((item) => item.id !== ringId));
  }, []);

  const uploadCustomSound = useCallback(async (file: File): Promise<CustomSound> => {
    const isAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i.test(file.name);
    if (!isAudio) {
      throw new Error('Please choose an audio file (MP3, WAV, M4A, or OGG).');
    }
    if (file.size > MAX_CUSTOM_SOUND_BYTES) {
      throw new Error('Audio file must be 5 MB or smaller.');
    }

    const id: CustomSoundId = `custom:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const cleanName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Custom Sound';
    const durationSeconds = await readAudioDuration(file);
    await saveCustomSoundBlob(id, file);

    const metadata: CustomSound = {
      id,
      name: cleanName.slice(0, 42),
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      durationSeconds,
      createdAt: new Date().toISOString(),
    };

    setCustomSounds((prev) => [metadata, ...prev]);
    return metadata;
  }, []);

  const deleteCustomSound = useCallback((soundId: CustomSoundId) => {
    stopActiveCustomAudio();
    void deleteCustomSoundBlob(soundId);
    setCustomSounds((prev) => prev.filter((s) => s.id !== soundId));
    setHabits((prev) =>
      prev.map((h) => (h.soundId === soundId ? {...h, soundId: 'dewdrop'} : h))
    );
  }, []);

  const updatePrefs = useCallback((partial: Partial<AppPreferences>) => {
    setPrefs((prev) => ({...prev, ...partial}));
  }, []);

  const clearHistory = useCallback(() => {
    setLogs([]);
  }, []);

  const resetStarterHabits = useCallback(() => {
    setHabits(DEFAULT_HABITS.map((h) => ({...h, createdAt: new Date().toISOString()})));
    setRingQueue([]);
  }, []);

  return {
    habits,
    logs,
    prefs,
    customSounds,
    ringQueue,
    nowMs,
    wakeLockSupported: wakeLock.isSupported,
    wakeLockActive: wakeLock.isActive,
    nativeAlarmsCount,
    toggleHabit,
    saveHabit,
    deleteHabit,
    addPreset,
    logCompletion,
    deleteLog,
    triggerTestRing,
    completeActiveRing,
    snoozeActiveRing,
    dismissActiveRing,
    uploadCustomSound,
    deleteCustomSound,
    updatePrefs,
    clearHistory,
    resetStarterHabits,
  };
}
