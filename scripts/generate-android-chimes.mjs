import fs from 'fs';
import path from 'path';

const SAMPLE_RATE = 22050;

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  fs.writeFileSync(filePath, buf);
}

function renderChime(durationSec, notes) {
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);
  const out = new Float32Array(totalSamples);

  for (const note of notes) {
    const startIdx = Math.floor(note.start * SAMPLE_RATE);
    const lenSamples = Math.floor(note.duration * SAMPLE_RATE);
    const endIdx = Math.min(totalSamples, startIdx + lenSamples);

    for (let i = startIdx; i < endIdx; i++) {
      const localT = (i - startIdx) / SAMPLE_RATE;
      const progress = localT / note.duration;
      const freq =
        note.freqEnd !== undefined
          ? note.freq * Math.pow(note.freqEnd / note.freq, progress)
          : note.freq;

      // Smooth attack & exponential decay envelope
      const attack = Math.min(1, localT / 0.015);
      const decay = Math.exp(-4.2 * progress);
      const env = attack * decay * note.amp;

      let wave = Math.sin(2 * Math.PI * freq * localT);
      if (note.type === 'triangle') {
        wave = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * freq * localT));
      }

      out[i] += wave * env;
    }
  }

  return out;
}

const CHIMES = {
  dewdrop: renderChime(0.8, [
    {freq: 587.33, freqEnd: 659.25, start: 0, duration: 0.28, amp: 0.55, type: 'sine'},
    {freq: 880.0, freqEnd: 932.33, start: 0.14, duration: 0.45, amp: 0.5, type: 'sine'},
  ]),
  soft_bell: renderChime(1.1, [
    {freq: 523.25, start: 0, duration: 0.85, amp: 0.48, type: 'sine'},
    {freq: 1046.5, start: 0, duration: 0.55, amp: 0.18, type: 'triangle'},
    {freq: 783.99, start: 0.22, duration: 0.78, amp: 0.42, type: 'sine'},
  ]),
  marimba: renderChime(0.75, [
    {freq: 440.0, start: 0, duration: 0.2, amp: 0.52, type: 'triangle'},
    {freq: 554.37, start: 0.14, duration: 0.2, amp: 0.5, type: 'triangle'},
    {freq: 659.25, start: 0.28, duration: 0.35, amp: 0.52, type: 'triangle'},
  ]),
  zen_gong: renderChime(1.4, [
    {freq: 261.63, start: 0, duration: 1.3, amp: 0.5, type: 'sine'},
    {freq: 392.0, start: 0.03, duration: 1.05, amp: 0.22, type: 'sine'},
    {freq: 523.25, start: 0.06, duration: 0.85, amp: 0.14, type: 'triangle'},
  ]),
  crisp_chime: renderChime(0.85, [
    {freq: 987.77, start: 0, duration: 0.22, amp: 0.45, type: 'sine'},
    {freq: 1318.51, start: 0.13, duration: 0.38, amp: 0.48, type: 'sine'},
    {freq: 1567.98, start: 0.26, duration: 0.48, amp: 0.36, type: 'sine'},
  ]),
  double_tap: renderChime(0.5, [
    {freq: 698.46, start: 0, duration: 0.12, amp: 0.5, type: 'sine'},
    {freq: 698.46, start: 0.16, duration: 0.16, amp: 0.55, type: 'sine'},
  ]),
};

const rawDir = path.resolve(process.cwd(), 'android/app/src/main/res/raw');
for (const [name, samples] of Object.entries(CHIMES)) {
  writeWav(path.join(rawDir, `${name}.wav`), samples);
}

console.log(`Generated ${Object.keys(CHIMES).length} Android raw WAV ringtones in ${rawDir}`);
