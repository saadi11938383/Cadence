import {
  Bell,
  CheckCircle2,
  Music,
  Package,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Square,
  Sun,
  Trash2,
  Upload,
  Vibrate,
  Volume2,
} from 'lucide-react';
import {ChangeEvent, useEffect, useRef, useState} from 'react';
import {AppPreferences, CustomSound, CustomSoundId, SoundId} from '../types/habit';
import {formatFileSize} from '../utils/customSoundStore';
import {
  initNativeNotifications,
  isNativeAndroid,
  isNativeApp,
  sendNativeTestNotification,
  triggerNativeHaptics,
} from '../utils/nativeAndroid';
import {
  getNotificationPermission,
  playRingtone,
  requestNotificationPermission,
  sendBrowserNotification,
  SOUND_OPTIONS,
  stopActiveCustomAudio,
  triggerVibration,
  unlockAudioEngine,
} from '../utils/soundEngine';
import {PWAInstallButton} from './PWAInstallButton';

interface SoundsViewProps {
  prefs: AppPreferences;
  customSounds: CustomSound[];
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  nativeAlarmsCount: number;
  onUploadCustomSound: (file: File) => Promise<CustomSound>;
  onDeleteCustomSound: (soundId: CustomSoundId) => void;
  onUpdatePrefs: (partial: Partial<AppPreferences>) => void;
  onClearHistory: () => void;
  onResetStarters: () => void;
  onNotifyToast: (message: string) => void;
}

export function SoundsView({
  prefs,
  customSounds,
  wakeLockSupported,
  wakeLockActive,
  nativeAlarmsCount,
  onUploadCustomSound,
  onDeleteCustomSound,
  onUpdatePrefs,
  onClearHistory,
  onResetStarters,
  onNotifyToast,
}: SoundsViewProps) {
  const [playingId, setPlayingId] = useState<SoundId | null>(null);
  const [permission, setPermission] = useState(() => getNotificationPermission());
  const [swStatus, setSwStatus] = useState<'checking' | 'ready' | 'unsupported'>('checking');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runningNative = isNativeApp();
  const runningAndroidAPK = isNativeAndroid();

  useEffect(() => {
    if (runningNative) {
      setSwStatus('ready');
      return;
    }
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        setSwStatus(reg ? 'ready' : 'checking');
      })
      .catch(() => setSwStatus('unsupported'));
  }, [runningNative]);

  useEffect(() => {
    return () => {
      stopActiveCustomAudio();
    };
  }, []);

  const handleAudition = (id: SoundId) => {
    unlockAudioEngine();
    if (playingId === id) {
      stopActiveCustomAudio();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
    playRingtone(id, prefs.masterVolume, () => {
      setPlayingId((curr) => (curr === id ? null : curr));
    });
    triggerVibration(id, prefs.vibrationEnabled);
    void triggerNativeHaptics(prefs.vibrationEnabled);
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsUploading(true);
    try {
      const added = await onUploadCustomSound(file);
      onNotifyToast(`Added custom sound "${added.name}"`);
      handleAudition(added.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to import audio file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleEnableNotifications = async () => {
    if (runningNative) {
      const granted = await initNativeNotifications();
      if (granted) {
        onUpdatePrefs({notificationsEnabled: true});
        onNotifyToast('Android offline notifications enabled');
      } else {
        onNotifyToast('Enable notifications in Android App Settings');
      }
      return;
    }

    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      onUpdatePrefs({notificationsEnabled: true});
      sendBrowserNotification(
        'Cadence Notifications Active',
        'You will receive habit reminders right on schedule.'
      );
      onNotifyToast('Browser notifications enabled');
    } else if (result === 'denied') {
      onNotifyToast('Notifications blocked in browser settings');
    }
  };

  const handleTestOfflineRing = async () => {
    unlockAudioEngine();
    playRingtone('dewdrop', prefs.masterVolume);
    triggerVibration('dewdrop', prefs.vibrationEnabled);
    void triggerNativeHaptics(prefs.vibrationEnabled);

    if (runningNative) {
      const ok = await sendNativeTestNotification('dewdrop');
      onNotifyToast(
        ok
          ? 'Scheduled Android offline alarm test (rings in ~1.5s)'
          : 'Played local offline chime'
      );
      return;
    }

    if (permission === 'granted') {
      sendBrowserNotification(
        'Cadence Offline Ring Test',
        'Your local chime and offline alert engine are working.'
      );
      onNotifyToast('Offline chime and notification triggered');
    } else {
      onNotifyToast('Offline chime played (allow alerts for system pop-ups)');
    }
  };

  return (
    <section aria-labelledby="sounds-heading" className="space-y-6">
      <div>
        <h1 id="sounds-heading" className="font-display text-2xl sm:text-3xl font-bold text-[#E6E8EE]">
          Sounds, Offline & APK
        </h1>
        <p className="mt-1 text-sm text-[#9BA3B4]">
          Audition local chimes, verify zero-internet readiness, and build or install the Android APK.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Ringtone Studio + Offline Readiness */}
        <div className="lg:col-span-7 space-y-5">
          {/* Ringtone Studio */}
          <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
                  Ringtone Studio
                </h2>
                <p className="text-xs text-[#9BA3B4] mt-0.5">
                  Synthesized 100% locally and bundled as native Android WAV chimes—no internet required.
                </p>
              </div>
              <span className="font-mono text-xs text-[#A8DAB5] tabular-nums shrink-0">
                {Math.round(prefs.masterVolume * 100)}% vol
              </span>
            </div>

            {/* Volume Slider */}
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#232732] px-4 py-3">
              <Volume2 className="w-4 h-4 text-[#A8DAB5] shrink-0" aria-hidden="true" />
              <label htmlFor="master-volume" className="sr-only">
                Master ringtone volume
              </label>
              <input
                id="master-volume"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={prefs.masterVolume}
                onChange={(e) => onUpdatePrefs({masterVolume: Number(e.target.value)})}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Your Custom Uploaded Sounds */}
            <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#E6E8EE]">Your Custom Sounds</h3>
                  <p className="text-xs text-[#9BA3B4] mt-0.5">
                    Import MP3, WAV, M4A, or OGG clips (up to 5 MB) stored locally offline.
                  </p>
                </div>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a"
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#A8DAB5] px-4 text-xs font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] active:scale-[0.98] transition whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{isUploading ? 'Saving...' : 'Upload Sound'}</span>
                  </button>
                </div>
              </div>

              {uploadError && (
                <div className="rounded-2xl bg-[#F2B8B5]/12 border border-[#F2B8B5]/30 px-4 py-2.5 text-xs text-[#F2B8B5]">
                  {uploadError}
                </div>
              )}

              {customSounds.length === 0 ? (
                <div className="rounded-2xl bg-[#161920] border border-white/[0.05] px-4 py-3.5 text-xs text-[#9BA3B4]">
                  No custom sounds uploaded yet. Upload your own ringtone or voice cue and pick it inside any habit.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {customSounds.map((sound) => {
                    const isPlaying = playingId === sound.id;
                    return (
                      <div
                        key={sound.id}
                        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#D0BCFF]/14 text-[#D0BCFF] flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#E6E8EE] truncate">
                              {sound.name}
                            </div>
                            <div className="text-xs text-[#9BA3B4] tabular-nums">
                              {formatFileSize(sound.sizeBytes)}
                              {sound.durationSeconds !== null
                                ? ` · ${sound.durationSeconds}s`
                                : ''}
                              {' · Stored offline'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAudition(sound.id)}
                            className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium transition ${
                              isPlaying
                                ? 'bg-[#A8DAB5] text-[#0B2E19]'
                                : 'bg-[#232732] text-[#E6E8EE] hover:bg-[#2A2F3D]'
                            }`}
                          >
                            {isPlaying ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            )}
                            <span>{isPlaying ? 'Stop' : 'Preview'}</span>
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${sound.name}`}
                            onClick={() => {
                              onDeleteCustomSound(sound.id);
                              onNotifyToast(`Removed "${sound.name}"`);
                            }}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E7687] hover:text-[#F2B8B5] hover:bg-white/[0.05] transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Built-in Chimes */}
            <div className="mt-5 pt-4 border-t border-white/[0.06]">
              <h3 className="text-sm font-semibold text-[#E6E8EE] mb-3">Built-in Chimes</h3>
              <div className="divide-y divide-white/[0.06]">
                {SOUND_OPTIONS.map((sound) => {
                  const isPlaying = playingId === sound.id;
                  return (
                    <div
                      key={sound.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#E6E8EE]">{sound.name}</div>
                        <div className="text-xs text-[#9BA3B4]">{sound.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAudition(sound.id)}
                        className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-medium transition shrink-0 ${
                          isPlaying
                            ? 'bg-[#A8DAB5] text-[#0B2E19]'
                            : 'bg-[#232732] text-[#E6E8EE] hover:bg-[#2A2F3D]'
                        }`}
                      >
                        {isPlaying ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        <span>{isPlaying ? 'Playing' : 'Preview'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Offline Readiness Status Card */}
          <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#A8DAB5] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
                    Offline Readiness
                  </h2>
                  <p className="text-xs text-[#9BA3B4] mt-0.5">
                    Every timer, ringtone, and schedule runs locally on your device without Wi-Fi or mobile data.
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#9BA3B4]">Runtime Engine</span>
                <span className="font-medium text-[#E6E8EE] text-right">
                  {runningAndroidAPK
                    ? 'Android Native APK'
                    : runningNative
                      ? 'Native Capacitor App'
                      : 'Web / Installable PWA'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#9BA3B4]">Offline App Cache</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#A8DAB5]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {runningNative
                      ? 'Bundled in APK'
                      : swStatus === 'ready'
                        ? 'Cached for offline use'
                        : 'Active in session'}
                  </span>
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#9BA3B4]">Background Timer</span>
                <span className="font-medium text-[#E6E8EE] text-right">
                  {runningNative
                    ? `Android AlarmManager · ${nativeAlarmsCount} queued`
                    : 'Dedicated Web Worker'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[#9BA3B4]">Audio & Habit Storage</span>
                <span className="font-medium text-[#E6E8EE]">100% Local · Zero network needed</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestOfflineRing}
              className="w-full min-h-[46px] rounded-2xl bg-[#232732] text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] active:scale-[0.98] transition"
            >
              Test Offline Ring Now
            </button>
          </div>
        </div>

        {/* Right Column: Alerts, Wake Lock, Android APK Kit, Data */}
        <div className="lg:col-span-5 space-y-5">
          {/* Device Alerts & Wake Lock */}
          <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
              Device Alerts & Power
            </h2>

            {/* Notifications */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.06]">
              <div className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-[#A8C7FA] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-[#E6E8EE]">System Notifications</div>
                  <p className="text-xs text-[#9BA3B4] mt-0.5">
                    {runningNative
                      ? 'Uses Android exact offline alarms even when app is closed'
                      : permission === 'granted'
                        ? 'Allowed · Pop-ups fire even when tab is minimized'
                        : permission === 'denied'
                          ? 'Blocked · Enable notifications in browser site settings'
                          : permission === 'unsupported'
                            ? 'Not supported here; in-app alerts still ring'
                            : 'Allow pop-up notifications when timers ring'}
                  </p>
                </div>
              </div>
              {runningNative || permission === 'granted' ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.notificationsEnabled}
                  aria-label="Toggle system notifications"
                  onClick={() =>
                    onUpdatePrefs({notificationsEnabled: !prefs.notificationsEnabled})
                  }
                  className="min-h-[44px] min-w-[56px] flex items-center justify-end shrink-0"
                >
                  <span
                    className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${
                      prefs.notificationsEnabled
                        ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                        : 'bg-[#232732] border-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block rounded-full transition-transform ${
                        prefs.notificationsEnabled
                          ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                          : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
                      }`}
                    />
                  </span>
                </button>
              ) : (
                permission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="min-h-[44px] rounded-xl bg-[#A8DAB5] px-3.5 text-xs font-semibold text-[#0B2E19] hover:bg-[#B8E4C4] transition whitespace-nowrap shrink-0"
                  >
                    Allow
                  </button>
                )
              )}
            </div>

            {/* Vibration */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
              <div className="flex items-start gap-3">
                <Vibrate className="w-5 h-5 text-[#D0BCFF] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-[#E6E8EE]">Android Haptic Vibration</div>
                  <p className="text-xs text-[#9BA3B4] mt-0.5">
                    Pulse device motor alongside each chime
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.vibrationEnabled}
                aria-label="Toggle vibration"
                onClick={() => onUpdatePrefs({vibrationEnabled: !prefs.vibrationEnabled})}
                className="min-h-[44px] min-w-[56px] flex items-center justify-end shrink-0"
              >
                <span
                  className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${
                    prefs.vibrationEnabled
                      ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                      : 'bg-[#232732] border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full transition-transform ${
                      prefs.vibrationEnabled
                        ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                        : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* Keep Screen Awake (Wake Lock API) */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sun className="w-5 h-5 text-[#F7C6A3] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-[#E6E8EE]">Keep Screen Awake</div>
                  <p className="text-xs text-[#9BA3B4] mt-0.5">
                    {!wakeLockSupported
                      ? 'Not supported in this browser'
                      : wakeLockActive
                        ? 'Active · Screen stays on for uninterrupted short timers'
                        : 'Prevents screen sleep during rapid drills like 20s breaks'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                disabled={!wakeLockSupported}
                aria-checked={prefs.keepScreenAwake}
                aria-label="Toggle keep screen awake"
                onClick={() => onUpdatePrefs({keepScreenAwake: !prefs.keepScreenAwake})}
                className="min-h-[44px] min-w-[56px] flex items-center justify-end shrink-0 disabled:opacity-40"
              >
                <span
                  className={`relative inline-flex h-8 w-14 items-center rounded-full border transition-colors ${
                    prefs.keepScreenAwake
                      ? 'bg-[#A8DAB5] border-[#A8DAB5]'
                      : 'bg-[#232732] border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full transition-transform ${
                      prefs.keepScreenAwake
                        ? 'h-6 w-6 translate-x-7 bg-[#0B2E19]'
                        : 'h-4 w-4 translate-x-1.5 bg-[#9BA3B4]'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Android APK Build & Download Guide */}
          <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Package className="w-5 h-5 text-[#A8DAB5] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
                  Get the Android APK
                </h2>
                <p className="text-xs text-[#9BA3B4] mt-1 leading-relaxed">
                  Your Capacitor Android project with bundled offline ringtones and exact alarm permissions is ready to compile into an installable APK.
                </p>
              </div>
            </div>

            <ol className="space-y-2.5 text-xs text-[#E6E8EE] pt-1">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-[#A8DAB5] shrink-0">01</span>
                <span className="text-[#9BA3B4]">
                  <strong className="text-[#E6E8EE]">Easiest (No Android Studio):</strong> Push or export this project to GitHub, open the{' '}
                  <strong className="text-[#E6E8EE]">Actions</strong> tab, and run{' '}
                  <strong className="text-[#E6E8EE]">Build Android APK</strong> to download{' '}
                  <span className="font-mono text-[#E6E8EE]">Cadence-Android.apk</span>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-[#A8DAB5] shrink-0">02</span>
                <span className="text-[#9BA3B4]">
                  <strong className="text-[#E6E8EE]">Local Build:</strong> Run{' '}
                  <span className="font-mono text-[#E6E8EE]">npm run android:sync</span> then open the{' '}
                  <span className="font-mono text-[#E6E8EE]">android</span> folder in Android Studio and select{' '}
                  <strong className="text-[#E6E8EE]">Build APK(s)</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-[#A8DAB5] shrink-0">03</span>
                <span className="text-[#9BA3B4]">
                  <strong className="text-[#E6E8EE]">Install on Phone:</strong> Transfer the APK to your Android phone, tap it to install, and allow Notifications & Alarms for 100% offline ringing.
                </span>
              </li>
            </ol>

            {!runningNative && (
              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-[#9BA3B4]">
                  <Smartphone className="w-4 h-4 text-[#A8C7FA]" aria-hidden="true" />
                  <span>Or install immediately as an offline PWA:</span>
                </div>
                <PWAInstallButton variant="card" />
              </div>
            )}
          </div>

          {/* Local Data Controls */}
          <div className="rounded-3xl bg-[#1A1D24] border border-white/[0.07] p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#E6E8EE]">
              Local Data
            </h2>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full min-h-[44px] flex items-center justify-between rounded-2xl bg-[#232732] px-4 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] transition"
              >
                <span>Clear Completion History</span>
                <Trash2 className="w-4 h-4 text-[#9BA3B4]" />
              </button>
            ) : (
              <div className="rounded-2xl bg-[#F2B8B5]/10 border border-[#F2B8B5]/25 p-3.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#F2B8B5]">Clear all logs?</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[36px] px-3 rounded-xl bg-[#232732] text-xs text-[#E6E8EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                      onNotifyToast('Completion history cleared');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#F2B8B5] text-xs font-semibold text-[#531010]"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[44px] flex items-center justify-between rounded-2xl bg-[#232732] px-4 text-xs font-medium text-[#E6E8EE] hover:bg-[#2A2F3D] transition"
              >
                <span>Restore Starter Habits</span>
                <RotateCcw className="w-4 h-4 text-[#9BA3B4]" />
              </button>
            ) : (
              <div className="rounded-2xl bg-[#F7C6A3]/10 border border-[#F7C6A3]/25 p-3.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#F7C6A3]">Reset habit list?</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] px-3 rounded-xl bg-[#232732] text-xs text-[#E6E8EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetStarters();
                      setConfirmReset(false);
                      onNotifyToast('Starter habits restored');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#F7C6A3] text-xs font-semibold text-[#472006]"
                  >
                    Restore
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
