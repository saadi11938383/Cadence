import {BuiltInSoundId, CustomSound, SoundId} from '../types/habit';
import {getCustomSoundBlob} from './customSoundStore';

export interface SoundOption {
  id: BuiltInSoundId;
  name: string;
  description: string;
  vibratePattern: number[];
}

export const SOUND_OPTIONS: SoundOption[] = [
  {
    id: 'dewdrop',
    name: 'Dewdrop',
    description: 'Clean two-note ascending water chime',
    vibratePattern: [120, 80, 120],
  },
  {
    id: 'soft-bell',
    name: 'Soft Bell',
    description: 'Warm harmonic chime with gentle shimmer',
    vibratePattern: [200, 100, 150],
  },
  {
    id: 'marimba',
    name: 'Marimba Pulse',
    description: 'Three rhythmic wooden notes',
    vibratePattern: [90, 60, 90, 60, 140],
  },
  {
    id: 'zen-gong',
    name: 'Zen Bowl',
    description: 'Deep resonant meditation tone',
    vibratePattern: [300],
  },
  {
    id: 'crisp-chime',
    name: 'Crisp Chime',
    description: 'Bright high-clarity desk alert',
    vibratePattern: [140, 70, 220],
  },
  {
    id: 'double-tap',
    name: 'Gentle Tap',
    description: 'Subtle short double-pulse cue',
    vibratePattern: [80, 70, 80],
  },
];

let sharedAudioCtx: AudioContext | null = null;
let activeCustomAudio: HTMLAudioElement | null = null;
let activeCustomUrl: string | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudioEngine(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function stopActiveCustomAudio(): void {
  if (activeCustomAudio) {
    try {
      activeCustomAudio.pause();
      activeCustomAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeCustomAudio = null;
  }
  if (activeCustomUrl) {
    URL.revokeObjectURL(activeCustomUrl);
    activeCustomUrl = null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  freqEnd?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.001, gainPeak), now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playBuiltInRingtone(soundId: BuiltInSoundId, volume = 0.75): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = Math.max(0.05, Math.min(1, volume)) * 0.36;

  switch (soundId) {
    case 'dewdrop':
      scheduleTone(ctx, 587.33, 0, 0.28, v, 'sine', 659.25);
      scheduleTone(ctx, 880, 0.14, 0.42, v * 0.9, 'sine', 932.33);
      break;
    case 'soft-bell':
      scheduleTone(ctx, 523.25, 0, 0.85, v, 'sine');
      scheduleTone(ctx, 1046.5, 0, 0.55, v * 0.35, 'triangle');
      scheduleTone(ctx, 783.99, 0.22, 0.75, v * 0.75, 'sine');
      break;
    case 'marimba':
      scheduleTone(ctx, 440, 0, 0.18, v, 'triangle');
      scheduleTone(ctx, 554.37, 0.14, 0.18, v * 0.95, 'triangle');
      scheduleTone(ctx, 659.25, 0.28, 0.32, v, 'triangle');
      break;
    case 'zen-gong':
      scheduleTone(ctx, 261.63, 0, 1.3, v * 0.95, 'sine');
      scheduleTone(ctx, 392.0, 0.03, 1.05, v * 0.4, 'sine');
      scheduleTone(ctx, 523.25, 0.06, 0.85, v * 0.25, 'triangle');
      break;
    case 'crisp-chime':
      scheduleTone(ctx, 987.77, 0, 0.22, v * 0.85, 'sine');
      scheduleTone(ctx, 1318.51, 0.13, 0.38, v * 0.9, 'sine');
      scheduleTone(ctx, 1567.98, 0.26, 0.48, v * 0.65, 'sine');
      break;
    case 'double-tap':
      scheduleTone(ctx, 698.46, 0, 0.11, v * 0.85, 'sine');
      scheduleTone(ctx, 698.46, 0.16, 0.14, v * 0.95, 'sine');
      break;
  }
}

export function playRingtone(soundId: SoundId, volume = 0.75, onEnded?: () => void): void {
  stopActiveCustomAudio();

  if (soundId.startsWith('custom:')) {
    void (async () => {
      const blob = await getCustomSoundBlob(soundId);
      if (!blob) {
        // Graceful fallback if audio blob is missing
        playBuiltInRingtone('dewdrop', volume);
        onEnded?.();
        return;
      }

      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = Math.max(0.05, Math.min(1, volume));
      activeCustomAudio = audio;
      activeCustomUrl = url;

      const finish = () => {
        if (activeCustomAudio === audio) {
          stopActiveCustomAudio();
        }
        onEnded?.();
      };

      audio.onended = finish;
      audio.onerror = () => {
        finish();
        playBuiltInRingtone('dewdrop', volume);
      };

      try {
        await audio.play();
      } catch {
        // Fallback via Web Audio decode if HTMLAudioElement is restricted
        finish();
        try {
          const ctx = getAudioContext();
          if (ctx) {
            const arrayBuf = await blob.arrayBuffer();
            const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
            const source = ctx.createBufferSource();
            const gain = ctx.createGain();
            source.buffer = audioBuf;
            gain.gain.value = Math.max(0.05, Math.min(1, volume));
            source.connect(gain);
            gain.connect(ctx.destination);
            source.onended = () => onEnded?.();
            source.start();
            return;
          }
        } catch {
          playBuiltInRingtone('dewdrop', volume);
        }
      }
    })();
    return;
  }

  playBuiltInRingtone(soundId as BuiltInSoundId, volume);
  if (onEnded) {
    window.setTimeout(onEnded, 850);
  }
}

export function playCompletionChime(volume = 0.75): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = Math.max(0.05, Math.min(1, volume)) * 0.3;
  scheduleTone(ctx, 523.25, 0, 0.2, v, 'sine');
  scheduleTone(ctx, 659.25, 0.11, 0.22, v, 'sine');
  scheduleTone(ctx, 783.99, 0.22, 0.4, v * 0.9, 'sine');
}

export function triggerVibration(soundId: SoundId, enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  const option = SOUND_OPTIONS.find((s) => s.id === soundId);
  try {
    navigator.vibrate(option ? option.vibratePattern : [160, 80, 160]);
  } catch {
    // Ignore unsupported vibration context
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string, tag?: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const notification = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: tag || 'cadence-reminder',
      silent: false,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => {
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: tag || 'cadence-reminder',
          });
        })
        .catch(() => {});
    }
  }
}

export function getSoundName(soundId: SoundId, customSounds: CustomSound[] = []): string {
  if (soundId.startsWith('custom:')) {
    const found = customSounds.find((s) => s.id === soundId);
    return found ? found.name : 'Custom Sound';
  }
  return SOUND_OPTIONS.find((s) => s.id === soundId)?.name ?? 'Dewdrop';
}
