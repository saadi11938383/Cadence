import {CompletionLog, HabitSchedule} from '../types/habit';

export const DAY_LABELS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function parseTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number.parseInt(hStr || '0', 10);
  const m = Number.parseInt(mStr || '0', 10);
  return Math.max(0, Math.min(23, isNaN(h) ? 0 : h)) * 60 + Math.max(0, Math.min(59, isNaN(m) ? 0 : m));
}

export function formatTime12h(timeStr: string): string {
  const mins = parseTimeToMinutes(timeStr);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isWithinActiveWindow(schedule: HabitSchedule, now: Date = new Date()): boolean {
  if (!schedule.enabled) return true;
  if (schedule.daysOfWeek.length === 0) return false;

  const startMins = parseTimeToMinutes(schedule.startTime);
  const endMins = parseTimeToMinutes(schedule.endTime);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const today = now.getDay();

  // Normal daytime window (e.g., 09:00 to 22:00)
  if (startMins < endMins) {
    if (!schedule.daysOfWeek.includes(today)) return false;
    return currentMins >= startMins && currentMins < endMins;
  }

  // Same start and end means all day on selected weekdays
  if (startMins === endMins) {
    return schedule.daysOfWeek.includes(today);
  }

  // Overnight window (e.g., 22:00 to 06:00)
  if (currentMins >= startMins) {
    return schedule.daysOfWeek.includes(today);
  }
  const yesterday = (today + 6) % 7;
  return currentMins < endMins && schedule.daysOfWeek.includes(yesterday);
}

export function getNextWindowLabel(schedule: HabitSchedule, now: Date = new Date()): string {
  if (!schedule.enabled) return 'Always on';
  if (schedule.daysOfWeek.length === 0) return 'No active days selected';

  const startMins = parseTimeToMinutes(schedule.startTime);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const today = now.getDay();

  // Check if later today
  if (schedule.daysOfWeek.includes(today) && currentMins < startMins) {
    return `Resumes today at ${formatTime12h(schedule.startTime)}`;
  }

  // Check next 7 days
  for (let offset = 1; offset <= 7; offset++) {
    const candidateDay = (today + offset) % 7;
    if (schedule.daysOfWeek.includes(candidateDay)) {
      if (offset === 1) {
        return `Resumes tomorrow at ${formatTime12h(schedule.startTime)}`;
      }
      return `Resumes ${DAY_NAMES_SHORT[candidateDay]} at ${formatTime12h(schedule.startTime)}`;
    }
  }

  return `Resumes at ${formatTime12h(schedule.startTime)}`;
}

export function formatInterval(totalSeconds: number): string {
  const safe = Math.max(1, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(' ');
}

export function splitSecondsToHMS(totalSeconds: number): {hours: number; minutes: number; seconds: number} {
  const safe = Math.max(1, Math.round(totalSeconds));
  return {
    hours: Math.floor(safe / 3600),
    minutes: Math.floor((safe % 3600) / 60),
    seconds: safe % 60,
  };
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatScheduleSummary(schedule: HabitSchedule): string {
  if (!schedule.enabled) return 'Manual On/Off';
  return `${formatTime12h(schedule.startTime)} – ${formatTime12h(schedule.endTime)}`;
}

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DaySlot {
  dateKey: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
  label: string;
}

export function getLast7Days(reference: Date = new Date()): DaySlot[] {
  const todayKey = getDateKey(reference);
  const days: DaySlot[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(reference);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = getDateKey(d);
    days.push({
      dateKey: key,
      weekdayShort: DAY_LABELS_SHORT[d.getDay()],
      dayNumber: d.getDate(),
      isToday: key === todayKey,
      label: d.toLocaleDateString(undefined, {weekday: 'long', month: 'short', day: 'numeric'}),
    });
  }
  return days;
}

export function calculateStreaks(logs: CompletionLog[], habitId?: string): {current: number; best: number} {
  const filtered = habitId ? logs.filter((l) => l.habitId === habitId) : logs;
  if (filtered.length === 0) return {current: 0, best: 0};

  const uniqueDates = Array.from(new Set(filtered.map((l) => l.dateKey))).sort();
  if (uniqueDates.length === 0) return {current: 0, best: 0};

  const toDayNumber = (dateKey: string): number => {
    const [y, m, d] = dateKey.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  let best = 1;
  let run = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    if (toDayNumber(uniqueDates[i]) - toDayNumber(uniqueDates[i - 1]) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const todayNum = toDayNumber(getDateKey(new Date()));
  const lastLogNum = toDayNumber(uniqueDates[uniqueDates.length - 1]);
  let current = 0;

  if (todayNum - lastLogNum <= 1) {
    current = 1;
    for (let i = uniqueDates.length - 2; i >= 0; i--) {
      if (toDayNumber(uniqueDates[i + 1]) - toDayNumber(uniqueDates[i]) === 1) {
        current += 1;
      } else {
        break;
      }
    }
  }

  return {current, best};
}

export function estimateDailyGoal(intervalSeconds: number, schedule: HabitSchedule): number {
  const safeInterval = Math.max(10, intervalSeconds);
  let activeMinutes = 12 * 60;
  if (schedule.enabled) {
    const start = parseTimeToMinutes(schedule.startTime);
    const end = parseTimeToMinutes(schedule.endTime);
    activeMinutes = end > start ? end - start : 24 * 60 - start + end;
    if (activeMinutes <= 0) activeMinutes = 12 * 60;
  }
  const estimated = Math.floor((activeMinutes * 60) / safeInterval);
  return Math.max(1, Math.min(24, estimated));
}

export function formatClockTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
}

/**
 * Generates up to `maxCount` upcoming valid ring timestamps (epoch ms) strictly inside
 * the habit's active hours window and active weekdays, for native Android AlarmManager scheduling.
 */
export function generateUpcomingTriggerTimes(
  intervalSeconds: number,
  schedule: HabitSchedule,
  startFromMs: number,
  maxCount = 16
): number[] {
  const stepMs = Math.max(5, intervalSeconds) * 1000;
  const results: number[] = [];

  if (!schedule.enabled) {
    let cursor = startFromMs;
    for (let i = 0; i < maxCount; i++) {
      results.push(cursor);
      cursor += stepMs;
    }
    return results;
  }

  if (schedule.daysOfWeek.length === 0) return results;

  const startMins = parseTimeToMinutes(schedule.startTime);
  const maxHorizonMs = startFromMs + 7 * 24 * 60 * 60 * 1000; // Look ahead up to 7 days
  let cursor = startFromMs;
  let guard = 0;

  while (results.length < maxCount && cursor <= maxHorizonMs && guard < 4000) {
    guard += 1;
    const candidateDate = new Date(cursor);

    if (isWithinActiveWindow(schedule, candidateDate)) {
      results.push(cursor);
      cursor += stepMs;
    } else {
      // Jump cleanly to the start of the next active window instead of iterating minute-by-minute
      const nextWindow = new Date(candidateDate);
      const startHour = Math.floor(startMins / 60);
      const startMin = startMins % 60;
      const currentMins = candidateDate.getHours() * 60 + candidateDate.getMinutes();

      if (currentMins >= startMins) {
        nextWindow.setDate(nextWindow.getDate() + 1);
      }
      nextWindow.setHours(startHour, startMin, 0, 0);

      // Advance day until an active weekday is found
      let dayAttempts = 0;
      while (!schedule.daysOfWeek.includes(nextWindow.getDay()) && dayAttempts < 8) {
        nextWindow.setDate(nextWindow.getDate() + 1);
        dayAttempts += 1;
      }

      const nextWindowMs = nextWindow.getTime();
      if (nextWindowMs <= cursor) {
        cursor += 60 * 1000;
      } else {
        // First ring of the new active window fires after one interval (or right at start + interval)
        cursor = nextWindowMs + stepMs;
      }
    }
  }

  return results;
}

