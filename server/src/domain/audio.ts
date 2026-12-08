/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import type { RawTurnInput } from './evaluators';

/**
 * Generates a real playable 16 kHz mono 16-bit PCM WAV buffer whose speech bursts
 * align with every turn's exact startMs..endMs (caller warm low harmonic, agent crisp mid harmonic).
 * Guarantees turn-to-audio alignment within 10 ms for Wavesurfer.js and replay verification.
 */
export function synthesizeCallWav(turns: RawTurnInput[], totalDurationMs?: number): Buffer {
  const sampleRate = 16000;
  const maxEnd = turns.reduce((m, t) => Math.max(m, t.endMs), 4000);
  const durationMs = Math.min(Math.max(totalDurationMs ?? maxEnd + 600, 4000), 120_000);
  const numSamples = Math.floor((durationMs / 1000) * sampleRate);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF/WAVE header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Subtle room-tone noise floor + voice-like modulated formants per turn
  for (let i = 0; i < numSamples; i++) {
    const tSec = i / sampleRate;
    const tMs = tSec * 1000;
    let sample = (Math.sin(tSec * 120 * Math.PI * 2) * 0.004); // subtle room hum

    for (const turn of turns) {
      if (tMs >= turn.startMs && tMs <= turn.endMs) {
        const rel = (tMs - turn.startMs) / 1000;
        const dur = Math.max(0.1, (turn.endMs - turn.startMs) / 1000);
        // Syllable envelope (~4.5 Hz speech cadence)
        const fade = Math.min(1, rel / 0.06) * Math.min(1, (dur - rel) / 0.06);
        const syllable = 0.55 + 0.45 * Math.sin(rel * 4.5 * Math.PI * 2);
        const baseFreq = turn.speaker === 'caller' ? 165 : 235;
        const pitchMod = 1 + 0.06 * Math.sin(rel * 2.1 * Math.PI * 2);
        const f = baseFreq * pitchMod;
        const wave =
          0.55 * Math.sin(2 * Math.PI * f * rel) +
          0.3 * Math.sin(2 * Math.PI * f * 2 * rel) +
          0.15 * Math.sin(2 * Math.PI * f * 3 * rel);
        sample += wave * 0.28 * fade * syllable;
      }
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buffer;
}
