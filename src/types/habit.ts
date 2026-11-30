export type HabitCategory = 'eye-care' | 'hydration' | 'posture' | 'mindfulness' | 'custom';

export type BuiltInSoundId =
  | 'dewdrop'
  | 'soft-bell'
  | 'marimba'
  | 'zen-gong'
  | 'crisp-chime'
  | 'double-tap';

export type CustomSoundId = `custom:${string}`;

export type SoundId = BuiltInSoundId | CustomSoundId;

export interface CustomSound {
  id: CustomSoundId;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  createdAt: string;
}

export interface HabitSchedule {
  enabled: boolean;
  /** 24h HH:MM format, e.g. "09:00" */
  startTime: string;
  /** 24h HH:MM format, e.g. "22:00" */
  endTime: string;
  /** 0 = Sunday .. 6 = Saturday */
  daysOfWeek: number[];
}

export interface Habit {
  id: string;
  name: string;
  cue: string;
  category: HabitCategory;
  /** Repeat interval in total seconds (supports seconds, minutes, hours) */
  intervalSeconds: number;
  /** Optional guided countdown in seconds when reminder rings (0 = none) */
  actionDurationSeconds: number;
  /** Master On/Off toggle */
  isEnabled: boolean;
  schedule: HabitSchedule;
  soundId: SoundId;
  /** Epoch ms for next ring when enabled and within active window */
  nextTriggerAt: number | null;
  /** Target check-ins per day */
  dailyGoal: number;
  createdAt: string;
}

export interface CompletionLog {
  id: string;
  habitId: string;
  habitName: string;
  category: HabitCategory;
  completedAt: string;
  /** Local YYYY-MM-DD */
  dateKey: string;
  source: 'timer' | 'manual';
}

export interface AppPreferences {
  masterVolume: number;
  vibrationEnabled: boolean;
  notificationsEnabled: boolean;
  keepScreenAwake: boolean;
}

export interface PresetTemplate {
  id: string;
  name: string;
  cue: string;
  category: HabitCategory;
  intervalSeconds: number;
  actionDurationSeconds: number;
  schedule: HabitSchedule;
  soundId: SoundId;
  dailyGoal: number;
  summary: string;
}

export interface ActiveRingItem {
  id: string;
  habitId: string;
  triggeredAt: number;
}

export type AppTab = 'habits' | 'presets' | 'progress' | 'sounds';

export interface CategoryMeta {
  id: HabitCategory;
  label: string;
  tintHex: string;
  tintBg: string;
  tintText: string;
  ringStroke: string;
}
