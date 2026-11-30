import {BellRing, Check, Pencil} from 'lucide-react';
import {CATEGORY_META} from '../data/presets';
import {CustomSound, Habit} from '../types/habit';
import {
  formatCountdown,
  formatInterval,
  formatScheduleSummary,
  getNextWindowLabel,
  isWithinActiveWindow,
} from '../utils/schedule';
import {getSoundName} from '../utils/soundEngine';
import {CategoryIcon} from './CategoryIcon';

interface HabitCardProps {
  habit: Habit;
  nowMs: number;
  todayCount: number;
  customSounds: CustomSound[];
  onToggle: (id: string) => void;
  onEdit: (habit: Habit) => void;
  onQuickLog: (id: string) => void;
  onTestRing: (id: string) => void;
}

export function HabitCard({
  habit,
  nowMs,
  todayCount,
  customSounds,
  onToggle,
  onEdit,
  onQuickLog,
  onTestRing,
}: HabitCardProps) {
  const meta = CATEGORY_META[habit.category];
  const nowDate = new Date(nowMs);
  const inWindow = isWithinActiveWindow(habit.schedule, nowDate);
  const remainingMs = habit.nextTriggerAt ? Math.max(0, habit.nextTriggerAt - nowMs) : 0;

  const progressRatio = Math.min(1, todayCount / Math.max(1, habit.dailyGoal));

  let statusLabel = 'Paused';
  let statusDetail = 'Turn on to begin repeating reminders';

  if (habit.isEnabled) {
    if (inWindow && habit.nextTriggerAt !== null) {
      statusLabel = 'Next ring';
      statusDetail = formatCountdown(remainingMs);
    } else if (!inWindow) {
      statusLabel = 'Outside active hours';
      statusDetail = getNextWindowLabel(habit.schedule, nowDate);
    } else {
      statusLabel = 'Starting';
      statusDetail = formatCountdown(habit.intervalSeconds * 1000);
    }
  }

  return (
    <article
      className={`rounded-3xl border p-5 transition-colors duration-150 ${
        habit.isEnabled
          ? 'bg-[#1A1D24] border-white/[0.09]'
          : 'bg-[#161920] border-white/[0.05]'
      }`}
    >
      {/* Top Row: Category Icon + Title + Material You Switch */}
      <div className="flex items-start justify-between gap-4">
        <button
          type="button"
          onClick={() => onEdit(habit)}
          className="flex items-start gap-3.5 text-left min-w-0 flex-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8DAB5] rounded-xl"
        >
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-opacity ${meta.tintBg} ${meta.tintText} ${
              habit.isEnabled ? 'opacity-100' : 'opacity-65'
            }`}
          >
            <CategoryIcon category={habit.category} className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 className="font-display text-base font-semibold text-[#E6E8EE] group-hover:text-[#A8DAB5] transition-colors truncate">
              {habit.name}
            </h3>
            <p className="mt-0.5 text-xs text-[#9BA3B4] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-[#E6E8EE]/90 font-medium">Every {formatInterval(habit.intervalSeconds)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatScheduleSummary(habit.schedule)}</span>
              {habit.actionDurationSeconds > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatInterval(habit.actionDurationSeconds)} timer</span>
                </>
              )}
            </p>
          </div>
        </button>

        {/* Tactile Android Material 3 Switch (≥ 52x44 touch hitbox) */}
        <button
          type="button"
          role="switch"
          aria-checked={habit.isEnabled}
          aria-label={`Turn ${habit.name} ${habit.isEnabled ? 'off' : 'on'}`}
          onClick={() => onToggle(habit.id)}
          className="min-h-[44px] min-w-[56px] flex items-center justify-end shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8DAB5] rounded-full"
        >
          <span
            className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors duration-150 ${
              habit.isEnabled
                ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                : 'bg-[#232732] border-white/15'
            }`}
          >
            <span
              className={`inline-block rounded-full transition-transform duration-150 ease-out ${
                habit.isEnabled
                  ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                  : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Live Countdown / Schedule Status Block */}
      <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-[#9BA3B4] flex items-center gap-1.5">
            <span>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{getSoundName(habit.soundId, customSounds)}</span>
          </div>
          {habit.isEnabled && inWindow ? (
            <div className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#E6E8EE] tabular-nums">
              {statusDetail}
            </div>
          ) : (
            <div className="mt-1.5 text-sm font-medium text-[#9BA3B4] truncate">
              {statusDetail}
            </div>
          )}
        </div>

        {/* Today's progress counter */}
        <div className="text-right shrink-0">
          <div className="text-xs text-[#9BA3B4]">Today</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-[#E6E8EE] tabular-nums">
            {todayCount}
            <span className="text-[#6E7687]"> / {habit.dailyGoal}</span>
          </div>
        </div>
      </div>

      {/* Subtle Progress Hairline */}
      <div className="mt-3 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-full transition-transform duration-300 origin-left"
          style={{
            backgroundColor: habit.isEnabled ? meta.tintHex : '#6E7687',
            transform: `scaleX(${progressRatio})`,
          }}
        />
      </div>

      {/* Action Footer Row */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickLog(habit.id)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#232732] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] active:scale-[0.98] transition whitespace-nowrap"
          >
            <Check className="w-4 h-4 text-[#A8DAB5]" aria-hidden="true" />
            <span>Log Done</span>
          </button>
          <button
            type="button"
            onClick={() => onTestRing(habit.id)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-transparent border border-white/[0.08] px-3.5 py-2 text-xs font-medium text-[#9BA3B4] hover:text-[#E6E8EE] hover:bg-white/[0.04] active:scale-[0.98] transition whitespace-nowrap"
          >
            <BellRing className="w-4 h-4" aria-hidden="true" />
            <span>Ring Now</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onEdit(habit)}
          aria-label={`Edit ${habit.name}`}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9BA3B4] hover:text-[#E6E8EE] hover:bg-white/[0.06] transition"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
