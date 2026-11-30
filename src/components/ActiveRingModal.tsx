import {BellRing, Check, Clock, Pause, Play, RotateCcw, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {CATEGORY_META} from '../data/presets';
import {ActiveRingItem, Habit} from '../types/habit';
import {formatCountdown, formatInterval} from '../utils/schedule';
import {
  playCompletionChime,
  playRingtone,
  stopActiveCustomAudio,
  unlockAudioEngine,
} from '../utils/soundEngine';
import {CategoryIcon} from './CategoryIcon';

interface ActiveRingModalProps {
  ringItem: ActiveRingItem;
  habit: Habit;
  queueLength: number;
  masterVolume: number;
  onComplete: (ringId: string, habitId: string) => void;
  onSnooze: (ringId: string, habitId: string, minutes: number) => void;
  onDismiss: (ringId: string, habitId: string) => void;
}

export function ActiveRingModal({
  ringItem,
  habit,
  queueLength,
  masterVolume,
  onComplete,
  onSnooze,
  onDismiss,
}: ActiveRingModalProps) {
  const meta = CATEGORY_META[habit.category];
  const hasActionTimer = habit.actionDurationSeconds > 0;

  const [secondsLeft, setSecondsLeft] = useState(habit.actionDurationSeconds);
  const [isRunning, setIsRunning] = useState(hasActionTimer);
  const [timerFinished, setTimerFinished] = useState(false);

  // Reset countdown when ringItem changes
  useEffect(() => {
    setSecondsLeft(habit.actionDurationSeconds);
    setIsRunning(habit.actionDurationSeconds > 0);
    setTimerFinished(false);
    return () => {
      stopActiveCustomAudio();
    };
  }, [ringItem.id, habit.actionDurationSeconds]);

  useEffect(() => {
    if (!hasActionTimer || !isRunning || timerFinished) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setIsRunning(false);
          setTimerFinished(true);
          playCompletionChime(masterVolume);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasActionTimer, isRunning, timerFinished, masterVolume]);

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const progress = hasActionTimer
    ? 1 - secondsLeft / Math.max(1, habit.actionDurationSeconds)
    : 1;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="active-ring-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1A1D24] border border-white/[0.1] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="w-10 h-1.5 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#9BA3B4]">
            <span className={meta.tintText}>{meta.label}</span>
            <span aria-hidden="true">·</span>
            <span>Every {formatInterval(habit.intervalSeconds)}</span>
            {queueLength > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#E6E8EE] font-medium">1 of {queueLength}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(ringItem.id, habit.id)}
            aria-label="Dismiss reminder"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#9BA3B4] hover:text-[#E6E8EE] hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Alert Body */}
        <div className="mt-3 text-center">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${meta.tintBg} ${meta.tintText}`}
          >
            <CategoryIcon category={habit.category} className="w-7 h-7" />
          </div>

          <h2 id="active-ring-title" className="mt-4 font-display text-2xl font-bold text-[#E6E8EE]">
            {habit.name}
          </h2>
          <p className="mt-2 text-sm text-[#9BA3B4] leading-relaxed max-w-xs mx-auto">
            {habit.cue}
          </p>
        </div>

        {/* Guided Action Countdown Ring (if configured) */}
        {hasActionTimer && (
          <div className="mt-6 flex flex-col items-center">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-44 h-44 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={timerFinished ? '#A8DAB5' : meta.ringStroke}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-700 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-3xl font-semibold text-[#E6E8EE] tabular-nums">
                  {formatCountdown(secondsLeft * 1000)}
                </span>
                <span className="mt-1 text-xs text-[#9BA3B4]">
                  {timerFinished ? 'Break complete' : isRunning ? 'Action timer' : 'Paused'}
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {!timerFinished && (
                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#232732] px-4 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] transition"
                >
                  {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isRunning ? 'Pause' : 'Resume'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSecondsLeft(habit.actionDurationSeconds);
                  setTimerFinished(false);
                  setIsRunning(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-transparent border border-white/[0.08] px-4 py-2 text-xs font-medium text-[#9BA3B4] hover:text-[#E6E8EE] transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-7 space-y-2.5">
          <button
            type="button"
            onClick={() => onComplete(ringItem.id, habit.id)}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#A8DAB5] px-5 py-3 text-sm font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition"
          >
            <Check className="w-4 h-4" />
            <span>{timerFinished ? 'Log & Continue' : 'Mark Done'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSnooze(ringItem.id, habit.id, 5)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#232732] px-4 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] active:scale-[0.98] transition"
            >
              <Clock className="w-4 h-4 text-[#A8C7FA]" />
              <span>Snooze 5m</span>
            </button>
            <button
              type="button"
              onClick={() => {
                unlockAudioEngine();
                playRingtone(habit.soundId, masterVolume);
              }}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#232732] px-4 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] active:scale-[0.98] transition"
            >
              <BellRing className="w-4 h-4 text-[#D0BCFF]" />
              <span>Replay Ring</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
