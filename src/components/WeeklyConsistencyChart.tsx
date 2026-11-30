import {BarChart2, Grid3X3} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {CATEGORY_META} from '../data/presets';
import {CompletionLog, Habit} from '../types/habit';
import {DAY_NAMES_SHORT, getDateKey} from '../utils/schedule';

interface WeeklyConsistencyChartProps {
  habits: Habit[];
  logs: CompletionLog[];
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
}

interface DayDatum {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  dayNumber: number;
  count: number;
  goal: number;
  pct: number;
  isToday: boolean;
  isInLast7Days: boolean;
}

type ChartMode = 'bar' | 'heatmap';

function buildLastNDays(
  numDays: number,
  logs: CompletionLog[],
  goal: number,
  habitId: string
): DayDatum[] {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const todayKey = getDateKey(today);

  const countByDate = new Map<string, number>();
  for (const log of logs) {
    if (habitId !== 'all' && log.habitId !== habitId) continue;
    countByDate.set(log.dateKey, (countByDate.get(log.dateKey) ?? 0) + 1);
  }

  const result: DayDatum[] = [];
  for (let i = numDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getDateKey(d);
    const count = countByDate.get(key) ?? 0;
    const safeGoal = Math.max(1, goal);
    const pct = Math.min(100, Math.round((count / safeGoal) * 100));

    result.push({
      dateKey: key,
      shortLabel: DAY_NAMES_SHORT[d.getDay()],
      fullLabel: d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      dayNumber: d.getDate(),
      count,
      goal: safeGoal,
      pct,
      isToday: key === todayKey,
      isInLast7Days: i < 7,
    });
  }
  return result;
}

function getHeatmapCellStyle(pct: number, count: number): {bg: string; label: string} {
  if (count === 0) return {bg: '#232732', label: 'No check-ins'};
  if (pct < 35) return {bg: '#213B2D', label: 'Light activity'};
  if (pct < 70) return {bg: '#346B4D', label: 'Steady progress'};
  if (pct < 100) return {bg: '#65AD82', label: 'Near target'};
  return {bg: '#A8DAB5', label: 'Goal met'};
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{payload: DayDatum}>;
}

function ConsistencyTooltip({active, payload}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl bg-[#111318] border border-white/[0.12] px-3.5 py-2.5 shadow-xl text-xs">
      <div className="font-medium text-[#E6E8EE]">{item.fullLabel}</div>
      <div className="mt-1 font-mono text-[#A8DAB5] tabular-nums">
        {item.count} / {item.goal} check-ins ({item.pct}%)
      </div>
    </div>
  );
}

export function WeeklyConsistencyChart({
  habits,
  logs,
  selectedDate,
  onSelectDate,
}: WeeklyConsistencyChartProps) {
  const [mode, setMode] = useState<ChartMode>('bar');
  const [habitScope, setHabitScope] = useState<string>('all');
  const [hoveredHeatCell, setHoveredHeatCell] = useState<DayDatum | null>(null);

  const scopedHabit = useMemo(
    () => (habitScope === 'all' ? null : habits.find((h) => h.id === habitScope) ?? null),
    [habits, habitScope]
  );

  const dailyGoal = useMemo(() => {
    if (scopedHabit) return Math.max(1, scopedHabit.dailyGoal);
    const sum = habits.reduce((acc, h) => acc + Math.max(1, h.dailyGoal), 0);
    return Math.max(1, sum);
  }, [habits, scopedHabit]);

  const accentHex = scopedHabit ? CATEGORY_META[scopedHabit.category].tintHex : '#A8DAB5';

  const weeklyData = useMemo(
    () => buildLastNDays(7, logs, dailyGoal, habitScope),
    [logs, dailyGoal, habitScope]
  );

  const heatmapData = useMemo(
    () => buildLastNDays(28, logs, dailyGoal, habitScope),
    [logs, dailyGoal, habitScope]
  );

  const weeklyStats = useMemo(() => {
    const totalCheckins = weeklyData.reduce((sum, d) => sum + d.count, 0);
    const activeDays = weeklyData.filter((d) => d.count > 0).length;
    const avgConsistency = Math.round(
      weeklyData.reduce((sum, d) => sum + d.pct, 0) / Math.max(1, weeklyData.length)
    );
    return {totalCheckins, activeDays, avgConsistency};
  }, [weeklyData]);

  const maxBarValue = useMemo(() => {
    const highestCount = Math.max(...weeklyData.map((d) => d.count), 0);
    return Math.max(dailyGoal, highestCount, 4);
  }, [weeklyData, dailyGoal]);

  const inspectedHeatDay =
    hoveredHeatCell ??
    heatmapData.find((d) => d.dateKey === selectedDate) ??
    heatmapData[heatmapData.length - 1];

  return (
    <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
            Weekly Check-in Consistency
          </h2>
          <p className="mt-1 text-xs text-[#9BA3B4] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
            <span className="text-[#E6E8EE] font-medium">
              {weeklyStats.totalCheckins} check-ins this week
            </span>
            <span aria-hidden="true">·</span>
            <span>{weeklyStats.avgConsistency}% avg goal</span>
            <span aria-hidden="true">·</span>
            <span>{weeklyStats.activeDays} of 7 active days</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Habit Filter Select */}
          {habits.length > 0 && (
            <label className="sr-only" htmlFor="consistency-habit-filter">
              Filter consistency chart by habit
            </label>
          )}
          {habits.length > 0 && (
            <select
              id="consistency-habit-filter"
              value={habitScope}
              onChange={(e) => setHabitScope(e.target.value)}
              className="min-h-[42px] max-w-[190px] truncate rounded-xl bg-[#232732] border border-white/[0.08] px-3 text-xs font-medium text-[#E6E8EE] focus:outline-none focus:border-[#A8DAB5]"
            >
              <option value="all">All Habits</option>
              {habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}

          {/* Chart Mode Segmented Switcher */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111318] border border-white/[0.06]"
            role="tablist"
            aria-label="Consistency visualization view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'bar'}
              onClick={() => setMode('bar')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                mode === 'bar'
                  ? 'bg-[#A8DAB5] text-[#0B2E19]'
                  : 'text-[#9BA3B4] hover:text-[#E6E8EE]'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Weekly Bar</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'heatmap'}
              onClick={() => setMode('heatmap')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                mode === 'heatmap'
                  ? 'bg-[#A8DAB5] text-[#0B2E19]'
                  : 'text-[#9BA3B4] hover:text-[#E6E8EE]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Heat Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visualization Canvas */}
      {mode === 'bar' ? (
        <div className="space-y-3">
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyData}
                margin={{top: 12, right: 12, left: -18, bottom: 2}}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={false}
                  tickLine={false}
                  tick={{fill: '#9BA3B4', fontSize: 12}}
                  dy={6}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, maxBarValue]}
                  axisLine={false}
                  tickLine={false}
                  tick={{fill: '#6E7687', fontSize: 11, fontFamily: 'JetBrains Mono'}}
                />
                <Tooltip
                  cursor={{fill: 'rgba(255,255,255,0.04)', radius: 10}}
                  content={<ConsistencyTooltip />}
                />
                <ReferenceLine
                  y={dailyGoal}
                  stroke="#A8C7FA"
                  strokeOpacity={0.55}
                  strokeDasharray="4 4"
                  label={{
                    value: `Goal ${dailyGoal}`,
                    position: 'insideTopRight',
                    fill: '#A8C7FA',
                    fontSize: 11,
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[10, 10, 3, 3]}
                  maxBarSize={44}
                  onClick={(_entry, index) => {
                    const clickedDay = typeof index === 'number' ? weeklyData[index] : undefined;
                    if (clickedDay) {
                      onSelectDate(clickedDay.dateKey);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {weeklyData.map((entry) => {
                    const isSelected = entry.dateKey === selectedDate;
                    let fill = '#2A2F3D';
                    if (entry.count > 0) {
                      fill = isSelected ? accentHex : entry.pct >= 100 ? accentHex : '#5E7A8F';
                    } else if (isSelected) {
                      fill = '#3B4254';
                    }
                    return (
                      <Cell
                        key={entry.dateKey}
                        fill={fill}
                        fillOpacity={isSelected ? 1 : entry.count > 0 ? 0.78 : 0.7}
                        stroke={isSelected ? '#E6E8EE' : 'none'}
                        strokeWidth={isSelected ? 1.5 : 0}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs text-[#9BA3B4]">
            <span>Tap any day bar to inspect its completion log below.</span>
            <span className="font-mono tabular-nums text-[#A8C7FA]">
              Daily target: {dailyGoal}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 4-Week (28-day) Rolling Heat Map */}
          <div className="grid grid-cols-7 gap-2">
            {heatmapData.slice(0, 7).map((d) => (
              <div
                key={`hdr-${d.dateKey}`}
                className="text-center text-[11px] font-medium text-[#6E7687] pb-0.5"
              >
                {d.shortLabel}
              </div>
            ))}

            {heatmapData.map((day) => {
              const {bg, label} = getHeatmapCellStyle(day.pct, day.count);
              const isSelected = day.dateKey === selectedDate;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onMouseEnter={() => setHoveredHeatCell(day)}
                  onMouseLeave={() => setHoveredHeatCell(null)}
                  onFocus={() => setHoveredHeatCell(day)}
                  onClick={() => {
                    if (day.isInLast7Days) {
                      onSelectDate(day.dateKey);
                    } else {
                      setHoveredHeatCell(day);
                    }
                  }}
                  aria-label={`${day.fullLabel}: ${day.count} of ${day.goal} check-ins, ${label}`}
                  className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center transition-transform duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8DAB5] ${
                    isSelected ? 'ring-2 ring-[#E6E8EE]' : 'border border-white/[0.05]'
                  }`}
                  style={{backgroundColor: bg}}
                >
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      day.pct >= 100 && day.count > 0 ? 'text-[#0B2E19]' : 'text-[#E6E8EE]'
                    }`}
                  >
                    {day.dayNumber}
                  </span>
                  {day.count > 0 && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        day.pct >= 100 ? 'text-[#0B2E19]/80' : 'text-[#E6E8EE]/75'
                      }`}
                    >
                      {day.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected / Hovered Cell Detail + Intensity Legend */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/[0.06] text-xs">
            <div className="text-[#9BA3B4] flex flex-wrap items-center gap-x-1.5 tabular-nums">
              <span className="font-medium text-[#E6E8EE]">{inspectedHeatDay.fullLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#A8DAB5]">
                {inspectedHeatDay.count} / {inspectedHeatDay.goal} ({inspectedHeatDay.pct}%)
              </span>
              <span aria-hidden="true">·</span>
              <span>{getHeatmapCellStyle(inspectedHeatDay.pct, inspectedHeatDay.count).label}</span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#6E7687] shrink-0">
              <span>Less</span>
              {['#232732', '#213B2D', '#346B4D', '#65AD82', '#A8DAB5'].map((swatch) => (
                <span
                  key={swatch}
                  className="w-3.5 h-3.5 rounded-[4px] border border-white/[0.06]"
                  style={{backgroundColor: swatch}}
                  aria-hidden="true"
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
