import {
  BarChart3,
  Bell,
  Clock,
  Flame,
  LayoutGrid,
  Plus,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {ActiveRingModal} from './components/ActiveRingModal';
import {CategoryIcon} from './components/CategoryIcon';
import {HabitCard} from './components/HabitCard';
import {HabitEditorSheet} from './components/HabitEditorSheet';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PresetsView} from './components/PresetsView';
import {ProgressView} from './components/ProgressView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SoundsView} from './components/SoundsView';
import {CATEGORY_META} from './data/presets';
import {useHabitStore} from './hooks/useHabitStore';
import {AppTab, Habit, PresetTemplate} from './types/habit';
import {
  calculateStreaks,
  formatCountdown,
  formatInterval,
  getDateKey,
  isWithinActiveWindow,
} from './utils/schedule';
import {
  getNotificationPermission,
  requestNotificationPermission,
  unlockAudioEngine,
} from './utils/soundEngine';

const NAV_ITEMS: {id: AppTab; label: string}[] = [
  {id: 'habits', label: 'Habits'},
  {id: 'presets', label: 'Presets'},
  {id: 'progress', label: 'Progress'},
  {id: 'sounds', label: 'Sounds'},
];

export default function App() {
  const {
    habits,
    logs,
    prefs,
    customSounds,
    ringQueue,
    nowMs,
    wakeLockSupported,
    wakeLockActive,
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
  } = useHabitStore();

  const [activeTab, setActiveTab] = useState<AppTab>('habits');
  const [habitFilter, setHabitFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [editorState, setEditorState] = useState<{
    open: boolean;
    habit: Habit | null;
  }>({open: false, habit: null});
  const [toast, setToast] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  };

  const todayKey = getDateKey(new Date(nowMs));
  const todayLogs = useMemo(() => logs.filter((l) => l.dateKey === todayKey), [logs, todayKey]);
  const overallStreaks = useMemo(() => calculateStreaks(logs), [logs]);

  const activeHabitsCount = useMemo(() => habits.filter((h) => h.isEnabled).length, [habits]);

  const filteredHabits = useMemo(() => {
    if (habitFilter === 'active') return habits.filter((h) => h.isEnabled);
    if (habitFilter === 'paused') return habits.filter((h) => !h.isEnabled);
    return habits;
  }, [habits, habitFilter]);

  const nextUpcomingHabit = useMemo(() => {
    const nowDate = new Date(nowMs);
    const activeInWindow = habits
      .filter((h) => h.isEnabled && h.nextTriggerAt !== null && isWithinActiveWindow(h.schedule, nowDate))
      .sort((a, b) => (a.nextTriggerAt ?? Infinity) - (b.nextTriggerAt ?? Infinity));
    return activeInWindow[0] ?? null;
  }, [habits, nowMs]);

  const totalDailyGoal = habits.reduce((sum, h) => sum + Math.max(1, h.dailyGoal), 0);
  const todayRatio = totalDailyGoal > 0 ? Math.min(1, todayLogs.length / totalDailyGoal) : 0;

  // Current active ring modal item
  const currentRingItem = ringQueue[0] ?? null;
  const currentRingHabit = currentRingItem
    ? habits.find((h) => h.id === currentRingItem.habitId) ?? null
    : null;

  const openNewHabit = () => {
    unlockAudioEngine();
    setEditorState({open: true, habit: null});
  };

  const openEditHabit = (habit: Habit) => {
    unlockAudioEngine();
    setEditorState({open: true, habit});
  };

  const handleCustomizePreset = (preset: PresetTemplate) => {
    setEditorState({
      open: true,
      habit: {
        id: '',
        name: preset.name,
        cue: preset.cue,
        category: preset.category,
        intervalSeconds: preset.intervalSeconds,
        actionDurationSeconds: preset.actionDurationSeconds,
        isEnabled: true,
        schedule: {...preset.schedule, daysOfWeek: [...preset.schedule.daysOfWeek]},
        soundId: preset.soundId,
        nextTriggerAt: null,
        dailyGoal: preset.dailyGoal,
        createdAt: new Date().toISOString(),
      },
    });
  };

  const handleAddPreset = (preset: PresetTemplate) => {
    unlockAudioEngine();
    addPreset(preset, true);
    setActiveTab('habits');
    showToast(`Added "${preset.name}"`);
  };

  const handleRequestNotifications = async () => {
    unlockAudioEngine();
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      updatePrefs({notificationsEnabled: true});
      showToast('Browser notifications enabled');
    } else if (perm === 'denied') {
      showToast('Notifications blocked in browser settings');
    }
  };

  return (
    <div className="min-h-dvh bg-[#111318] text-[#E6E8EE] flex flex-col">
      {/* Sticky Top Bar — strict 3-zone contract on desktop, compact 52px on mobile */}
      <header className="sticky top-0 z-30 h-[56px] md:h-[64px] bg-[#111318]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('habits')}
            className="font-display text-lg font-bold tracking-tight text-[#E6E8EE] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8DAB5] rounded-lg"
          >
            Cadence
          </button>

          {/* Zone 2: Desktop Single-Line Text Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#A8DAB5] border-[#A8DAB5]'
                      : 'text-[#9BA3B4] border-transparent hover:text-[#E6E8EE]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={openNewHabit}
              className="min-h-[40px] md:min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#A8DAB5] px-4 py-2 text-xs font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Habit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {activeTab === 'habits' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Primary Workspace: Habit Cards */}
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#E6E8EE]">
                    Your Habits
                  </h1>
                  <p className="mt-1 text-sm text-[#9BA3B4]">
                    {activeHabitsCount > 0
                      ? `${activeHabitsCount} active ${activeHabitsCount === 1 ? 'reminder' : 'reminders'} running on schedule`
                      : 'Toggle any reminder switch on to start its interval countdown'}
                  </p>
                </div>

                {/* Segmented Filter Control */}
                <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#1A1D24] border border-white/[0.06] self-start sm:self-auto">
                  {(
                    [
                      {id: 'all', label: `All (${habits.length})`},
                      {id: 'active', label: `Active (${activeHabitsCount})`},
                      {id: 'paused', label: `Paused (${habits.length - activeHabitsCount})`},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHabitFilter(f.id)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition whitespace-nowrap shrink-0 ${
                        habitFilter === f.id
                          ? 'bg-[#232732] text-[#E6E8EE]'
                          : 'text-[#9BA3B4] hover:text-[#E6E8EE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inline Notification Permission Prompt (only if default) */}
              {notifPerm === 'default' && (
                <div className="rounded-3xl bg-[#1A1D24] border border-[#A8C7FA]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#A8C7FA]/14 text-[#A8C7FA] flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-[#E6E8EE]">
                        Enable background reminder alerts
                      </div>
                      <p className="text-xs text-[#9BA3B4] mt-0.5">
                        Receive system pop-ups alongside custom chimes when you are working in another tab.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRequestNotifications}
                    className="min-h-[44px] px-4 rounded-xl bg-[#A8C7FA] text-xs font-semibold text-[#082756] hover:bg-[#BBD3FC] active:scale-[0.98] transition whitespace-nowrap shrink-0"
                  >
                    Enable Alerts
                  </button>
                </div>
              )}

              {/* Habit Cards Grid */}
              {filteredHabits.length === 0 ? (
                <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.06] p-10 text-center">
                  <p className="font-display text-base font-semibold text-[#E6E8EE]">
                    {habits.length === 0
                      ? 'No habit reminders yet'
                      : habitFilter === 'active'
                        ? 'No active reminders right now'
                        : 'All your reminders are currently active'}
                  </p>
                  <p className="mt-1.5 text-sm text-[#9BA3B4]">
                    {habits.length === 0
                      ? 'Create a custom interval reminder or pick one from Quick-Start Presets.'
                      : 'Switch filter or add a new recurring habit to build your daily rhythm.'}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={openNewHabit}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[#A8DAB5] px-5 text-xs font-semibold text-[#0B2E19]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Habit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('presets')}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[#232732] px-5 text-xs font-medium text-[#E6E8EE]"
                    >
                      <span>Browse Presets</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredHabits.map((habit) => {
                    const count = todayLogs.filter((l) => l.habitId === habit.id).length;
                    return (
                      <HabitCard
                        key={habit.id}
                        habit={habit}
                        nowMs={nowMs}
                        todayCount={count}
                        customSounds={customSounds}
                        onToggle={(id) => {
                          const target = habits.find((h) => h.id === id);
                          toggleHabit(id);
                          if (target) {
                            showToast(
                              target.isEnabled
                                ? `Paused "${target.name}"`
                                : `Started "${target.name}"`
                            );
                          }
                        }}
                        onEdit={openEditHabit}
                        onQuickLog={(id) => {
                          const target = habits.find((h) => h.id === id);
                          logCompletion(id, 'manual');
                          if (target) {
                            showToast(`Logged "${target.name}"`);
                          }
                        }}
                        onTestRing={triggerTestRing}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Overview Rail: Up Next & Today's Rhythm */}
            <aside className="lg:col-span-4 space-y-4">
              {/* Up Next Live Countdown Panel */}
              <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5">
                <div className="flex items-center justify-between text-xs text-[#9BA3B4]">
                  <span>Up Next</span>
                  <Clock className="w-4 h-4 text-[#A8DAB5]" aria-hidden="true" />
                </div>

                {nextUpcomingHabit && nextUpcomingHabit.nextTriggerAt ? (
                  <div className="mt-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                          CATEGORY_META[nextUpcomingHabit.category].tintBg
                        } ${CATEGORY_META[nextUpcomingHabit.category].tintText}`}
                      >
                        <CategoryIcon category={nextUpcomingHabit.category} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-base font-semibold text-[#E6E8EE] truncate">
                          {nextUpcomingHabit.name}
                        </div>
                        <div className="text-xs text-[#9BA3B4]">
                          Every {formatInterval(nextUpcomingHabit.intervalSeconds)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 font-mono text-4xl font-semibold tracking-tight text-[#A8DAB5] tabular-nums">
                      {formatCountdown(Math.max(0, nextUpcomingHabit.nextTriggerAt - nowMs))}
                    </div>
                    <p className="mt-2 text-xs text-[#9BA3B4] leading-relaxed">
                      {nextUpcomingHabit.cue}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 py-3">
                    <div className="font-display text-lg font-semibold text-[#E6E8EE]">
                      Quiet right now
                    </div>
                    <p className="mt-1 text-xs text-[#9BA3B4] leading-relaxed">
                      Turn on a habit switch to begin your next interval countdown, or adjust an active hours window.
                    </p>
                  </div>
                )}
              </div>

              {/* Today's Rhythm Summary */}
              <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#9BA3B4]">Today&apos;s Rhythm</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('progress')}
                    className="text-xs font-medium text-[#A8DAB5] hover:underline"
                  >
                    View Log
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <div className="font-mono text-2xl font-bold text-[#E6E8EE] tabular-nums">
                      {todayLogs.length}
                      <span className="text-sm font-normal text-[#6E7687]">
                        {' '}
                        / {totalDailyGoal || 0}
                      </span>
                    </div>
                    <div className="text-xs text-[#9BA3B4] mt-0.5">Check-ins done</div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-2xl font-bold text-[#E6E8EE] tabular-nums">
                      <Flame className="w-5 h-5 text-[#F7C6A3]" aria-hidden="true" />
                      <span>{overallStreaks.current}d</span>
                    </div>
                    <div className="text-xs text-[#9BA3B4] mt-0.5">Active streak</div>
                  </div>
                </div>

                <div className="mt-4 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A8DAB5] transition-all duration-300"
                    style={{width: `${Math.round(todayRatio * 100)}%`}}
                  />
                </div>
              </div>

              {/* Quick Install App Callout */}
              <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-3">
                <div>
                  <div className="font-display text-sm font-semibold text-[#E6E8EE]">
                    Keep Cadence on Your Home Screen
                  </div>
                  <p className="mt-1 text-xs text-[#9BA3B4] leading-relaxed">
                    Install as a standalone Android or desktop app for instant access and offline interval chimes.
                  </p>
                </div>
                <PWAInstallButton variant="card" />
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'presets' && (
          <PresetsView
            onAddPreset={handleAddPreset}
            onCustomizePreset={handleCustomizePreset}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            habits={habits}
            logs={logs}
            onDeleteLog={(logId) => {
              deleteLog(logId);
              showToast('Removed check-in entry');
            }}
          />
        )}

        {activeTab === 'sounds' && (
          <SoundsView
            prefs={prefs}
            customSounds={customSounds}
            wakeLockSupported={wakeLockSupported}
            wakeLockActive={wakeLockActive}
            nativeAlarmsCount={nativeAlarmsCount}
            onUploadCustomSound={uploadCustomSound}
            onDeleteCustomSound={deleteCustomSound}
            onUpdatePrefs={updatePrefs}
            onClearHistory={clearHistory}
            onResetStarters={resetStarterHabits}
            onNotifyToast={showToast}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (4 evenly distributed tabs, ergonomic thumb zone) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1A1D24]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {(
            [
              {id: 'habits', label: 'Habits', Icon: LayoutGrid},
              {id: 'presets', label: 'Presets', Icon: Sparkles},
              {id: 'progress', label: 'Progress', Icon: BarChart3},
              {id: 'sounds', label: 'Sounds', Icon: Volume2},
            ] as const
          ).map(({id, label, Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#A8DAB5]' : 'text-[#9BA3B4]'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-12 h-7 rounded-full transition-colors ${
                    active ? 'bg-[#A8DAB5]/18' : 'bg-transparent'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Habit Create / Edit Bottom Sheet */}
      {editorState.open && (
        <HabitEditorSheet
          initialHabit={editorState.habit}
          masterVolume={prefs.masterVolume}
          customSounds={customSounds}
          onUploadCustomSound={async (file) => {
            const added = await uploadCustomSound(file);
            showToast(`Added custom sound "${added.name}"`);
            return added;
          }}
          onSave={(draft, existingId) => {
            saveHabit(draft, existingId);
            showToast(existingId ? `Updated "${draft.name}"` : `Created "${draft.name}"`);
          }}
          onDelete={(id) => {
            const target = habits.find((h) => h.id === id);
            deleteHabit(id);
            if (target) showToast(`Deleted "${target.name}"`);
          }}
          onClose={() => setEditorState({open: false, habit: null})}
        />
      )}

      {/* Active Ring & Guided Action Countdown Modal */}
      {currentRingItem && currentRingHabit && (
        <ActiveRingModal
          ringItem={currentRingItem}
          habit={currentRingHabit}
          queueLength={ringQueue.length}
          masterVolume={prefs.masterVolume}
          onComplete={(ringId, habitId) => {
            completeActiveRing(ringId, habitId);
            showToast(`Completed "${currentRingHabit.name}"`);
          }}
          onSnooze={(ringId, habitId, mins) => {
            snoozeActiveRing(ringId, habitId, mins);
            showToast(`Snoozed "${currentRingHabit.name}" for ${mins}m`);
          }}
          onDismiss={dismissActiveRing}
        />
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-2xl bg-[#232732] border border-white/[0.12] px-4 py-3 text-xs font-medium text-[#E6E8EE] shadow-2xl"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
