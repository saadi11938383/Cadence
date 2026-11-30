import {Flame, Trash2, Trophy} from 'lucide-react';
import {useMemo, useState} from 'react';
import {CATEGORY_META} from '../data/presets';
import {CompletionLog, Habit} from '../types/habit';
import {
  calculateStreaks,
  formatClockTime,
  getDateKey,
  getLast7Days,
} from '../utils/schedule';
import {CategoryIcon} from './CategoryIcon';
import {WeeklyConsistencyChart} from './WeeklyConsistencyChart';

interface ProgressViewProps {
  habits: Habit[];
  logs: CompletionLog[];
  onDeleteLog: (logId: string) => void;
}

export function ProgressView({habits, logs, onDeleteLog}: ProgressViewProps) {
  const days = useMemo(() => getLast7Days(), []);
  const [selectedDate, setSelectedDate] = useState<string>(() => getDateKey(new Date()));

  const overallStreaks = useMemo(() => calculateStreaks(logs), [logs]);
  const selectedLogs = useMemo(
    () => logs.filter((l) => l.dateKey === selectedDate),
    [logs, selectedDate]
  );

  const selectedDayInfo = days.find((d) => d.dateKey === selectedDate) ?? days[days.length - 1];
  const totalDailyGoal = habits.reduce((sum, h) => sum + Math.max(1, h.dailyGoal), 0);
  const completionRatio =
    totalDailyGoal > 0 ? Math.min(1, selectedLogs.length / totalDailyGoal) : 0;

  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completionRatio);

  return (
    <section aria-labelledby="progress-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 id="progress-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#E6E8EE]">
            Daily Progress & Streaks
          </h1>
          <p className="mt-1 text-sm text-[#9BA3B4]">
            Track your check-ins, daily targets, and consecutive habit days.
          </p>
        </div>

        {/* Horizontal 7-Day Date Scroller */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Select date from past 7 days"
        >
          {days.map((day) => {
            const isSelected = day.dateKey === selectedDate;
            const dayCount = logs.filter((l) => l.dateKey === day.dateKey).length;
            return (
              <button
                key={day.dateKey}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedDate(day.dateKey)}
                className={`min-h-[56px] min-w-[48px] flex flex-col items-center justify-center rounded-2xl px-3 py-2 transition shrink-0 ${
                  isSelected
                    ? 'bg-[#A8DAB5] text-[#0B2E19]'
                    : 'bg-[#1A1D24] border border-white/[0.06] text-[#9BA3B4] hover:text-[#E6E8EE]'
                }`}
              >
                <span className="text-[11px] font-medium">{day.weekdayShort}</span>
                <span className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                  {day.dayNumber}
                </span>
                <span
                  className={`mt-1 h-1 w-4 rounded-full ${
                    dayCount > 0
                      ? isSelected
                        ? 'bg-[#0B2E19]'
                        : 'bg-[#A8DAB5]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Daily Completion Ring Card */}
        <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#A8DAB5"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <span className="absolute font-mono text-sm font-semibold text-[#E6E8EE] tabular-nums">
              {Math.round(completionRatio * 100)}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs text-[#9BA3B4]">
              {selectedDayInfo.isToday ? 'Today' : selectedDayInfo.label}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#E6E8EE] tabular-nums">
              {selectedLogs.length}
              <span className="text-sm font-normal text-[#6E7687]"> / {totalDailyGoal || 0}</span>
            </div>
            <div className="text-xs text-[#9BA3B4] mt-0.5">Completed check-ins</div>
          </div>
        </div>

        {/* Current Streak */}
        <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F7C6A3]/14 text-[#F7C6A3] flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[#9BA3B4]">Current Streak</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#E6E8EE] tabular-nums">
              {overallStreaks.current}{' '}
              <span className="text-sm font-sans font-normal text-[#9BA3B4]">
                {overallStreaks.current === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="text-xs text-[#9BA3B4] mt-0.5">Consecutive active days</div>
          </div>
        </div>

        {/* Best Streak */}
        <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D0BCFF]/14 text-[#D0BCFF] flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[#9BA3B4]">Best Streak</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#E6E8EE] tabular-nums">
              {overallStreaks.best}{' '}
              <span className="text-sm font-sans font-normal text-[#9BA3B4]">
                {overallStreaks.best === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="text-xs text-[#9BA3B4] mt-0.5">All-time record</div>
          </div>
        </div>
      </div>

      {/* Weekly Check-in Consistency Bar Chart & 4-Week Heat Map */}
      <WeeklyConsistencyChart
        habits={habits}
        logs={logs}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      {/* 2-Column Breakdown: Per-Habit Streaks + Selected Day Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Per-Habit Breakdown */}
        <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5">
          <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
            Habit Streaks & Targets
          </h2>
          {habits.length === 0 ? (
            <p className="mt-4 text-sm text-[#9BA3B4]">
              Create a habit to start tracking daily goals and streaks.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {habits.map((habit) => {
                const meta = CATEGORY_META[habit.category];
                const dayCount = selectedLogs.filter((l) => l.habitId === habit.id).length;
                const habitStreak = calculateStreaks(logs, habit.id);
                const pct = Math.min(100, Math.round((dayCount / Math.max(1, habit.dailyGoal)) * 100));

                return (
                  <div key={habit.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.tintBg} ${meta.tintText}`}
                        >
                          <CategoryIcon category={habit.category} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#E6E8EE] truncate">
                            {habit.name}
                          </div>
                          <div className="text-xs text-[#9BA3B4] flex items-center gap-1.5">
                            <span>{habitStreak.current}d streak</span>
                            <span aria-hidden="true">·</span>
                            <span>Best {habitStreak.best}d</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono text-sm tabular-nums text-[#E6E8EE]">
                        {dayCount}
                        <span className="text-[#6E7687]"> / {habit.dailyGoal}</span>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: meta.tintHex,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chronological Check-in Feed */}
        <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
              Completion Log
            </h2>
            <span className="text-xs text-[#9BA3B4]">{selectedDayInfo.label}</span>
          </div>

          {selectedLogs.length === 0 ? (
            <div className="mt-6 py-8 text-center">
              <p className="text-sm text-[#9BA3B4]">No check-ins logged on this date yet.</p>
              <p className="mt-1 text-xs text-[#6E7687]">
                Complete a reminder ring or tap Log Done on any habit card.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.06] max-h-[420px] overflow-y-auto pr-1">
              {selectedLogs.map((entry) => {
                const meta = CATEGORY_META[entry.category] ?? CATEGORY_META.custom;
                return (
                  <li
                    key={entry.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.tintBg} ${meta.tintText}`}
                      >
                        <CategoryIcon category={entry.category} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#E6E8EE] truncate">
                          {entry.habitName}
                        </div>
                        <div className="text-xs text-[#9BA3B4] flex items-center gap-1.5">
                          <span className="font-mono tabular-nums">
                            {formatClockTime(entry.completedAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.source === 'timer' ? 'Timer alert' : 'Manual log'}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteLog(entry.id)}
                      aria-label={`Remove check-in for ${entry.habitName}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E7687] hover:text-[#F2B8B5] hover:bg-white/[0.05] transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
