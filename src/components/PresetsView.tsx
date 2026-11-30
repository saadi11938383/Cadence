import {Plus, SlidersHorizontal} from 'lucide-react';
import {useState} from 'react';
import {CATEGORY_META, PRESET_TEMPLATES} from '../data/presets';
import {HabitCategory, PresetTemplate} from '../types/habit';
import {formatInterval, formatScheduleSummary} from '../utils/schedule';
import {getSoundName} from '../utils/soundEngine';
import {CategoryIcon} from './CategoryIcon';

interface PresetsViewProps {
  onAddPreset: (preset: PresetTemplate) => void;
  onCustomizePreset: (preset: PresetTemplate) => void;
}

type FilterOption = 'all' | 'eye-care' | 'hydration' | 'body';

const FILTERS: {id: FilterOption; label: string}[] = [
  {id: 'all', label: 'All Presets'},
  {id: 'eye-care', label: 'Eye Care'},
  {id: 'hydration', label: 'Hydration'},
  {id: 'body', label: 'Body & Focus'},
];

export function PresetsView({onAddPreset, onCustomizePreset}: PresetsViewProps) {
  const [filter, setFilter] = useState<FilterOption>('all');

  const visiblePresets = PRESET_TEMPLATES.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'body') return p.category === 'posture' || p.category === 'mindfulness';
    return p.category === (filter as HabitCategory);
  });

  return (
    <section aria-labelledby="presets-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 id="presets-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#E6E8EE]">
            Quick-Start Presets
          </h1>
          <p className="mt-1 text-sm text-[#9BA3B4]">
            Add proven interval routines in one tap, or customize their cadence and active hours first.
          </p>
        </div>

        {/* Interactive Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#1A1D24] border border-white/[0.06] overflow-x-auto">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#A8DAB5] text-[#0B2E19]'
                    : 'text-[#9BA3B4] hover:text-[#E6E8EE]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Presets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visiblePresets.map((preset) => {
          const meta = CATEGORY_META[preset.category];
          return (
            <article
              key={preset.id}
              className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${meta.tintBg} ${meta.tintText}`}
                  >
                    <CategoryIcon category={preset.category} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
                      {preset.name}
                    </h2>
                    <div className="mt-0.5 text-xs text-[#9BA3B4] flex flex-wrap items-center gap-x-1.5">
                      <span className={meta.tintText}>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>Every {formatInterval(preset.intervalSeconds)}</span>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-sm text-[#9BA3B4] leading-relaxed">{preset.summary}</p>

                {/* Unboxed clean metadata line */}
                <div className="mt-4 pt-3.5 border-t border-white/[0.06] text-xs text-[#9BA3B4] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span>{formatScheduleSummary(preset.schedule)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getSoundName(preset.soundId)}</span>
                  {preset.actionDurationSeconds > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatInterval(preset.actionDurationSeconds)} guided timer</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddPreset(preset)}
                  className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#A8DAB5] px-4 text-xs font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add & Start</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCustomizePreset(preset)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#232732] px-4 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] active:scale-[0.98] transition whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#9BA3B4]" />
                  <span>Customize</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
