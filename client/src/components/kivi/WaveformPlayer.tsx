/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import { Flag, Lock, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { formatTimecode } from '../../../../shared/domain';

export interface PlayerFlag {
  id: string | number;
  label: string;
  timestampMs: number;
  severity: 'critical' | 'major' | 'minor';
}

export interface PlayerTurn {
  idx: number;
  speaker: 'caller' | 'agent';
  startMs: number;
  endMs: number;
}

export function WaveformPlayer({
  audioUrl,
  durationMs,
  turns,
  flags,
  canListenAudio = true,
  seekToMs,
  onTimeUpdate,
  onFlagClick,
}: {
  audioUrl: string | null;
  durationMs: number;
  turns: PlayerTurn[];
  flags: PlayerFlag[];
  canListenAudio?: boolean;
  seekToMs?: { ms: number; nonce: number } | null;
  onTimeUpdate?: (ms: number) => void;
  onFlagClick?: (flag: PlayerFlag) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [rate, setRate] = useState(1);
  const [ready, setReady] = useState(false);

  const safeDuration = Math.max(durationMs, 1000);

  useEffect(() => {
    if (!canListenAudio || !audioUrl || !containerRef.current) return;
    setReady(false);
    setIsPlaying(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      height: 56,
      waveColor: '#3B4859',
      progressColor: '#5B9BFF',
      cursorColor: '#5B9BFF',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
      fetchParams: { credentials: 'include' },
    });

    ws.load(audioUrl);
    ws.on('ready', () => setReady(true));
    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('finish', () => setIsPlaying(false));
    ws.on('timeupdate', (sec) => {
      const ms = Math.round(sec * 1000);
      setCurrentMs(ms);
      onTimeUpdate?.(ms);
    });

    wsRef.current = ws;
    return () => {
      ws.destroy();
      wsRef.current = null;
    };
  }, [audioUrl, canListenAudio]);

  useEffect(() => {
    if (!seekToMs) return;
    const targetSec = Math.max(0, seekToMs.ms / 1000);
    setCurrentMs(seekToMs.ms);
    onTimeUpdate?.(seekToMs.ms);
    if (wsRef.current && ready) {
      wsRef.current.setTime(targetSec);
      wsRef.current.play().catch(() => {});
    }
  }, [seekToMs, ready]);

  // Keyboard shortcuts: Space play/pause, Left/Right skip 3s
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!wsRef.current || !ready) return;
    if (e.key === ' ') {
      e.preventDefault();
      wsRef.current.playPause();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      wsRef.current.setTime(Math.max(0, wsRef.current.getCurrentTime() - 3));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      wsRef.current.setTime(wsRef.current.getCurrentTime() + 3);
    }
  };

  if (!canListenAudio || !audioUrl) {
    return (
      <div className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex items-center gap-3 text-[var(--ink-2)] type-body-sm">
        <Lock className="w-4 h-4 shrink-0" />
        <span>Audio playback is restricted for your role. Redacted transcript and evaluator evidence remain available below.</span>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Call audio player. Press Space to play or pause, Left and Right arrows to seek."
      className="rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] p-4 flex flex-col gap-3 sticky top-16 z-20 kivi-shadow-1"
    >
      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => wsRef.current?.playPause()}
            disabled={!ready}
            aria-label={isPlaying ? 'Pause call audio' : 'Play call audio'}
            className="h-10 w-10 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center disabled:opacity-50"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              wsRef.current?.setTime(0);
              setCurrentMs(0);
            }}
            aria-label="Restart audio"
            className="h-9 w-9 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <div className="font-mono text-[13px] tabular-nums text-[var(--ink)] ml-1">
            {formatTimecode(currentMs)} <span className="text-[var(--ink-2)]">/ {formatTimecode(safeDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 type-label text-[var(--ink-2)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--caller)]" />
              Caller
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--agent)]" />
              Agent
            </span>
          </div>
          <div className="flex items-center gap-1">
            {[1, 1.25, 1.5].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRate(r);
                  wsRef.current?.setPlaybackRate(r);
                }}
                className={`h-8 px-2 rounded-[var(--radius-sm)] font-mono text-[12px] border ${
                  rate === r
                    ? 'bg-[var(--primary)]/15 border-[var(--primary)] text-[var(--primary)]'
                    : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-2)]'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Waveform + Pinned Flag Markers */}
      <div className="relative">
        <div ref={containerRef} className="w-full" />
        {/* Flag pins bar */}
        {flags.length > 0 && (
          <div className="relative h-6 mt-1">
            {flags.map((flag) => {
              const pct = Math.min(96, Math.max(2, (flag.timestampMs / safeDuration) * 100));
              const col =
                flag.severity === 'critical'
                  ? 'var(--failing)'
                  : flag.severity === 'major'
                    ? 'var(--review)'
                    : 'var(--primary)';
              return (
                <button
                  key={flag.id}
                  type="button"
                  onClick={() => {
                    wsRef.current?.setTime(flag.timestampMs / 1000);
                    wsRef.current?.play().catch(() => {});
                    onFlagClick?.(flag);
                  }}
                  style={{ left: `${pct}%`, color: col }}
                  title={`Jump to ${flag.label} at ${formatTimecode(flag.timestampMs)}`}
                  aria-label={`Jump to flag ${flag.label} at ${formatTimecode(flag.timestampMs)}`}
                  className="absolute -translate-x-1/2 top-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-medium hover:border-[var(--primary)] whitespace-nowrap"
                >
                  <Flag className="w-3 h-3" />
                  <span className="hidden lg:inline">{flag.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Speaker Activity Lanes */}
      <div className="flex flex-col gap-1">
        {(['caller', 'agent'] as const).map((spk) => (
          <div key={spk} className="flex items-center gap-2">
            <span className="w-12 type-label text-[var(--ink-2)] capitalize shrink-0">{spk}</span>
            <div className="relative flex-1 h-2 rounded bg-[var(--surface-2)] overflow-hidden">
              {turns
                .filter((t) => t.speaker === spk)
                .map((t) => {
                  const left = (t.startMs / safeDuration) * 100;
                  const width = Math.max(1.2, ((t.endMs - t.startMs) / safeDuration) * 100);
                  return (
                    <span
                      key={t.idx}
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        backgroundColor: spk === 'caller' ? 'var(--caller)' : 'var(--agent)',
                      }}
                      className="absolute top-0 bottom-0 rounded-sm opacity-85"
                    />
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
