import {Music, Play, Square, Trash2, Upload, X} from 'lucide-react';
import {ChangeEvent, FormEvent, useRef, useState} from 'react';
import {ALL_DAYS, CATEGORY_META} from '../data/presets';
import {CustomSound, Habit, HabitCategory, SoundId} from '../types/habit';
import {formatFileSize} from '../utils/customSoundStore';
import {
  DAY_LABELS_SHORT,
  estimateDailyGoal,
  formatInterval,
  splitSecondsToHMS,
} from '../utils/schedule';
import {
  playRingtone,
  SOUND_OPTIONS,
  stopActiveCustomAudio,
  unlockAudioEngine,
} from '../utils/soundEngine';
import {CategoryIcon} from './CategoryIcon';

interface HabitEditorSheetProps {
  initialHabit?: Habit | null;
  masterVolume: number;
  customSounds: CustomSound[];
  onUploadCustomSound: (file: File) => Promise<CustomSound>;
  onSave: (draft: Omit<Habit, 'id' | 'createdAt' | 'nextTriggerAt'>, existingId?: string) => void;
  onDelete?: (habitId: string) => void;
  onClose: () => void;
}

const INTERVAL_SHORTCUTS = [
  {label: '20s', h: 0, m: 0, s: 20},
  {label: '20m', h: 0, m: 20, s: 0},
  {label: '45m', h: 0, m: 45, s: 0},
  {label: '1h', h: 1, m: 0, s: 0},
  {label: '1h 30m', h: 1, m: 30, s: 0},
  {label: '2h', h: 2, m: 0, s: 0},
];

const ACTION_TIMER_SHORTCUTS = [
  {label: 'Off', seconds: 0},
  {label: '15s', seconds: 15},
  {label: '20s', seconds: 20},
  {label: '30s', seconds: 30},
  {label: '60s', seconds: 60},
];

export function HabitEditorSheet({
  initialHabit,
  masterVolume,
  customSounds,
  onUploadCustomSound,
  onSave,
  onDelete,
  onClose,
}: HabitEditorSheetProps) {
  const isEditing = Boolean(initialHabit && initialHabit.id);
  const initialHMS = splitSecondsToHMS(initialHabit?.intervalSeconds ?? 90 * 60);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialHabit?.name ?? '');
  const [cue, setCue] = useState(initialHabit?.cue ?? '');
  const [category, setCategory] = useState<HabitCategory>(initialHabit?.category ?? 'hydration');
  const [hours, setHours] = useState(initialHMS.hours);
  const [minutes, setMinutes] = useState(initialHMS.minutes);
  const [seconds, setSeconds] = useState(initialHMS.seconds);
  const [actionDurationSeconds, setActionDurationSeconds] = useState(
    initialHabit?.actionDurationSeconds ?? 0
  );
  const [scheduleEnabled, setScheduleEnabled] = useState(initialHabit?.schedule.enabled ?? true);
  const [startTime, setStartTime] = useState(initialHabit?.schedule.startTime ?? '09:00');
  const [endTime, setEndTime] = useState(initialHabit?.schedule.endTime ?? '22:00');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    initialHabit?.schedule.daysOfWeek ?? ALL_DAYS
  );
  const [soundId, setSoundId] = useState<SoundId>(initialHabit?.soundId ?? 'dewdrop');
  const [playingPreviewId, setPlayingPreviewId] = useState<SoundId | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isEnabled, setIsEnabled] = useState(initialHabit?.isEnabled ?? true);
  const [dailyGoal, setDailyGoal] = useState(initialHabit?.dailyGoal ?? 8);
  const [goalTouched, setGoalTouched] = useState(Boolean(initialHabit));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleClose = () => {
    stopActiveCustomAudio();
    onClose();
  };

  const handlePreviewSound = (id: SoundId) => {
    unlockAudioEngine();
    if (playingPreviewId === id) {
      stopActiveCustomAudio();
      setPlayingPreviewId(null);
      return;
    }
    setPlayingPreviewId(id);
    playRingtone(id, masterVolume, () => {
      setPlayingPreviewId((curr) => (curr === id ? null : curr));
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsUploading(true);
    try {
      const added = await onUploadCustomSound(file);
      setSoundId(added.id);
      handlePreviewSound(added.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load audio file.');
    } finally {
      setIsUploading(false);
    }
  };

  const totalIntervalSeconds = hours * 3600 + minutes * 60 + seconds;

  const updateHMS = (h: number, m: number, s: number) => {
    const safeH = Math.max(0, Math.min(23, Math.floor(h) || 0));
    const safeM = Math.max(0, Math.min(59, Math.floor(m) || 0));
    const safeS = Math.max(0, Math.min(59, Math.floor(s) || 0));
    setHours(safeH);
    setMinutes(safeM);
    setSeconds(safeS);
    if (!goalTouched) {
      const nextTotal = safeH * 3600 + safeM * 60 + safeS;
      if (nextTotal > 0) {
        setDailyGoal(
          estimateDailyGoal(nextTotal, {
            enabled: scheduleEnabled,
            startTime,
            endTime,
            daysOfWeek,
          })
        );
      }
    }
  };

  const toggleDay = (dayIdx: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('Please enter a habit name.');
      return;
    }
    if (totalIntervalSeconds < 5) {
      setErrorMsg('Interval must be at least 5 seconds.');
      return;
    }
    if (scheduleEnabled && daysOfWeek.length === 0) {
      setErrorMsg('Select at least one active day for your schedule.');
      return;
    }

    onSave(
      {
        name: trimmedName,
        cue: cue.trim() || `Time for ${trimmedName}.`,
        category,
        intervalSeconds: totalIntervalSeconds,
        actionDurationSeconds: Math.max(0, Math.min(600, Math.floor(actionDurationSeconds) || 0)),
        isEnabled,
        schedule: {
          enabled: scheduleEnabled,
          startTime,
          endTime,
          daysOfWeek,
        },
        soundId,
        dailyGoal: Math.max(1, Math.min(99, Math.floor(dailyGoal) || 1)),
      },
      isEditing && initialHabit ? initialHabit.id : undefined
    );
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-editor-title"
    >
      <div className="w-full md:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl md:rounded-3xl bg-[#1A1D24] border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="pt-3 pb-1 md:hidden flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] shrink-0">
          <h2 id="habit-editor-title" className="font-display text-lg font-semibold text-[#E6E8EE]">
            {isEditing ? 'Edit Habit Reminder' : 'New Habit Reminder'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close editor"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#9BA3B4] hover:text-[#E6E8EE] hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="habit-editor-form" onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6 flex-1">
          {errorMsg && (
            <div className="rounded-2xl bg-[#F2B8B5]/12 border border-[#F2B8B5]/30 px-4 py-3 text-sm text-[#F2B8B5]">
              {errorMsg}
            </div>
          )}

          {/* Habit Name & Cue */}
          <div className="space-y-4">
            <div>
              <label htmlFor="habit-name" className="block text-xs font-medium text-[#9BA3B4] mb-1.5">
                Habit Name
              </label>
              <input
                id="habit-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="e.g., Drink a glass of water"
                className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-4 text-sm text-[#E6E8EE] placeholder-[#6E7687] focus:outline-none focus:border-[#A8DAB5]"
              />
            </div>

            <div>
              <label htmlFor="habit-cue" className="block text-xs font-medium text-[#9BA3B4] mb-1.5">
                Notification Message (optional)
              </label>
              <input
                id="habit-cue"
                type="text"
                value={cue}
                onChange={(e) => setCue(e.target.value)}
                placeholder="e.g., Look 20 feet away from your screen for 20 seconds"
                className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-4 text-sm text-[#E6E8EE] placeholder-[#6E7687] focus:outline-none focus:border-[#A8DAB5]"
              />
            </div>
          </div>

          {/* Category Picker */}
          <div>
            <div className="text-xs font-medium text-[#9BA3B4] mb-2">Category</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.keys(CATEGORY_META) as HabitCategory[]).map((catKey) => {
                const meta = CATEGORY_META[catKey];
                const selected = category === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setCategory(catKey)}
                    className={`min-h-[44px] flex items-center justify-center sm:flex-col gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-medium border transition whitespace-nowrap ${
                      selected
                        ? 'bg-[#232732] border-[#A8DAB5] text-[#E6E8EE]'
                        : 'bg-[#161920] border-white/[0.06] text-[#9BA3B4] hover:text-[#E6E8EE]'
                    }`}
                  >
                    <span className={meta.tintText}>
                      <CategoryIcon category={catKey} className="w-4 h-4" />
                    </span>
                    <span>{meta.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Repeat Interval (Hours / Minutes / Seconds) */}
          <div className="pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium text-[#9BA3B4]">Repeat Interval</span>
              <span className="font-mono text-xs text-[#A8DAB5] tabular-nums">
                {totalIntervalSeconds >= 5 ? `Every ${formatInterval(totalIntervalSeconds)}` : 'Min 5s'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="interval-hours" className="block text-[11px] text-[#6E7687] mb-1">
                  Hours
                </label>
                <input
                  id="interval-hours"
                  type="number"
                  min={0}
                  max={23}
                  value={hours}
                  onChange={(e) => updateHMS(Number(e.target.value), minutes, seconds)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-3.5 text-center font-mono text-base text-[#E6E8EE] tabular-nums focus:outline-none focus:border-[#A8DAB5]"
                />
              </div>
              <div>
                <label htmlFor="interval-minutes" className="block text-[11px] text-[#6E7687] mb-1">
                  Minutes
                </label>
                <input
                  id="interval-minutes"
                  type="number"
                  min={0}
                  max={59}
                  value={minutes}
                  onChange={(e) => updateHMS(hours, Number(e.target.value), seconds)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-3.5 text-center font-mono text-base text-[#E6E8EE] tabular-nums focus:outline-none focus:border-[#A8DAB5]"
                />
              </div>
              <div>
                <label htmlFor="interval-seconds" className="block text-[11px] text-[#6E7687] mb-1">
                  Seconds
                </label>
                <input
                  id="interval-seconds"
                  type="number"
                  min={0}
                  max={59}
                  value={seconds}
                  onChange={(e) => updateHMS(hours, minutes, Number(e.target.value))}
                  className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-3.5 text-center font-mono text-base text-[#E6E8EE] tabular-nums focus:outline-none focus:border-[#A8DAB5]"
                />
              </div>
            </div>

            {/* Quick Interval Shortcuts */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {INTERVAL_SHORTCUTS.map((preset) => {
                const isMatch = hours === preset.h && minutes === preset.m && seconds === preset.s;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateHMS(preset.h, preset.m, preset.s)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition whitespace-nowrap ${
                      isMatch
                        ? 'bg-[#A8DAB5] text-[#0B2E19]'
                        : 'bg-[#232732] text-[#9BA3B4] hover:text-[#E6E8EE]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Guided Action Countdown */}
          <div className="pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-xs font-medium text-[#9BA3B4]">Guided Action Countdown</div>
                <p className="text-[11px] text-[#6E7687] mt-0.5">
                  Optional timer when it rings (e.g., 20s look-away break)
                </p>
              </div>
              <input
                type="number"
                aria-label="Action countdown seconds"
                min={0}
                max={600}
                value={actionDurationSeconds}
                onChange={(e) => setActionDurationSeconds(Math.max(0, Number(e.target.value) || 0))}
                className="w-20 min-h-[40px] rounded-xl bg-[#232732] border border-white/[0.08] px-2.5 text-center font-mono text-sm text-[#E6E8EE] tabular-nums focus:outline-none focus:border-[#A8DAB5]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ACTION_TIMER_SHORTCUTS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setActionDurationSeconds(opt.seconds)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition whitespace-nowrap ${
                    actionDurationSeconds === opt.seconds
                      ? 'bg-[#D0BCFF] text-[#2C1258]'
                      : 'bg-[#232732] text-[#9BA3B4] hover:text-[#E6E8EE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Timed Auto Turn-On & Turn-Off Schedule */}
          <div className="pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[#E6E8EE]">Active Hours Schedule</div>
                <p className="text-xs text-[#9BA3B4] mt-0.5">
                  Auto turn on and off at set times each day
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={scheduleEnabled}
                aria-label="Toggle active hours schedule"
                onClick={() => setScheduleEnabled((v) => !v)}
                className="min-h-[44px] min-w-[56px] flex items-center justify-end shrink-0"
              >
                <span
                  className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${
                    scheduleEnabled
                      ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                      : 'bg-[#232732] border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full transition-transform ${
                      scheduleEnabled
                        ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                        : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
                    }`}
                  />
                </span>
              </button>
            </div>

            {scheduleEnabled && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="schedule-start" className="block text-[11px] text-[#6E7687] mb-1">
                      Turn On At
                    </label>
                    <input
                      id="schedule-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-3.5 font-mono text-sm text-[#E6E8EE] focus:outline-none focus:border-[#A8DAB5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="schedule-end" className="block text-[11px] text-[#6E7687] mb-1">
                      Turn Off At
                    </label>
                    <input
                      id="schedule-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-3.5 font-mono text-sm text-[#E6E8EE] focus:outline-none focus:border-[#A8DAB5]"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-[#6E7687] mb-2">Active Days</div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAY_LABELS_SHORT.map((lbl, idx) => {
                      const active = daysOfWeek.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleDay(idx)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-xl text-xs font-semibold transition ${
                            active
                              ? 'bg-[#A8DAB5] text-[#0B2E19]'
                              : 'bg-[#232732] text-[#9BA3B4] hover:text-[#E6E8EE]'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notification Ringtone Picker */}
          <div className="pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <span className="text-xs font-medium text-[#9BA3B4]">Notification Ringtone</span>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-[#232732] border border-white/[0.08] px-3 text-xs font-medium text-[#A8DAB5] hover:bg-[#2A2F3D] transition whitespace-nowrap disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isUploading ? 'Loading...' : 'Add Your Own Sound'}</span>
                </button>
              </div>
            </div>

            {uploadError && (
              <div className="mb-3 rounded-xl bg-[#F2B8B5]/12 border border-[#F2B8B5]/30 px-3.5 py-2 text-xs text-[#F2B8B5]">
                {uploadError}
              </div>
            )}

            {/* Uploaded Custom Sounds */}
            {customSounds.length > 0 && (
              <div className="mb-3 space-y-2">
                <div className="text-[11px] font-medium text-[#6E7687]">Your Uploaded Sounds</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {customSounds.map((sound) => {
                    const selected = soundId === sound.id;
                    const playing = playingPreviewId === sound.id;
                    return (
                      <div
                        key={sound.id}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2 transition ${
                          selected
                            ? 'bg-[#232732] border-[#A8DAB5]'
                            : 'bg-[#161920] border-white/[0.06]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSoundId(sound.id);
                            handlePreviewSound(sound.id);
                          }}
                          className="text-left flex-1 min-w-0 py-1 pr-2 flex items-center gap-2.5"
                        >
                          <Music className="w-4 h-4 text-[#D0BCFF] shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#E6E8EE] truncate">
                              {sound.name}
                            </div>
                            <div className="text-[11px] text-[#9BA3B4] truncate tabular-nums">
                              {formatFileSize(sound.sizeBytes)}
                              {sound.durationSeconds !== null ? ` · ${sound.durationSeconds}s` : ''}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={playing ? `Stop ${sound.name}` : `Preview ${sound.name}`}
                          onClick={() => handlePreviewSound(sound.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#A8DAB5] hover:bg-white/[0.06] transition shrink-0"
                        >
                          {playing ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Built-in Chimes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SOUND_OPTIONS.map((sound) => {
                const selected = soundId === sound.id;
                const playing = playingPreviewId === sound.id;
                return (
                  <div
                    key={sound.id}
                    className={`flex items-center justify-between rounded-2xl border px-3.5 py-2 transition ${
                      selected
                        ? 'bg-[#232732] border-[#A8DAB5]'
                        : 'bg-[#161920] border-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSoundId(sound.id);
                        handlePreviewSound(sound.id);
                      }}
                      className="text-left flex-1 min-w-0 py-1 pr-2"
                    >
                      <div className="text-sm font-medium text-[#E6E8EE] truncate">{sound.name}</div>
                      <div className="text-[11px] text-[#9BA3B4] truncate">{sound.description}</div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Preview ${sound.name}`}
                      onClick={() => handlePreviewSound(sound.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#A8DAB5] hover:bg-white/[0.06] transition shrink-0"
                    >
                      {playing ? (
                        <Square className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Goal & Immediate Activation */}
          <div className="pt-2 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="daily-goal" className="block text-xs font-medium text-[#9BA3B4] mb-1.5">
                Daily Check-in Goal
              </label>
              <input
                id="daily-goal"
                type="number"
                min={1}
                max={99}
                value={dailyGoal}
                onChange={(e) => {
                  setGoalTouched(true);
                  setDailyGoal(Math.max(1, Number(e.target.value) || 1));
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#232732] border border-white/[0.08] px-4 font-mono text-sm text-[#E6E8EE] tabular-nums focus:outline-none focus:border-[#A8DAB5]"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#161920] border border-white/[0.06] px-4 py-2">
              <span className="text-sm font-medium text-[#E6E8EE]">Start Active</span>
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled}
                onClick={() => setIsEnabled((v) => !v)}
                className="min-h-[44px] min-w-[56px] flex items-center justify-end"
              >
                <span
                  className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${
                    isEnabled
                      ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                      : 'bg-[#232732] border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full transition-transform ${
                      isEnabled
                        ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                        : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Delete option when editing */}
          {isEditing && initialHabit && onDelete && (
            <div className="pt-3 border-t border-white/[0.06]">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#F2B8B5] hover:underline"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete this habit</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F2B8B5]/10 border border-[#F2B8B5]/25 px-4 py-3">
                  <span className="text-xs font-medium text-[#F2B8B5]">
                    Remove this habit permanently?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#E6E8EE] bg-[#232732]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(initialHabit.id);
                        onClose();
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#531010] bg-[#F2B8B5]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Sticky Footer CTA */}
        <div className="px-6 py-4 border-t border-white/[0.06] bg-[#1A1D24] flex items-center gap-3 shrink-0 pb-safe">
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 min-h-[48px] rounded-2xl bg-[#232732] text-sm font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="habit-editor-form"
            className="flex-[1.5] min-h-[48px] rounded-2xl bg-[#A8DAB5] text-sm font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition"
          >
            {isEditing ? 'Save Changes' : 'Create Habit'}
          </button>
        </div>
      </div>
    </div>
  );
}
