/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { MOTION } from './tokens';

gsap.registerPlugin(useGSAP);

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (!ref.current) return;
        gsap.from(ref.current, {
          y: MOTION.offsetY,
          opacity: 0,
          duration: MOTION.duration.md,
          delay,
          ease: MOTION.ease.enter,
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function Stagger({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (!ref.current) return;
        const items = Array.from(ref.current.children).slice(0, MOTION.maxStaggerItems);
        if (items.length === 0) return;
        gsap.from(items, {
          y: MOTION.offsetY,
          opacity: 0,
          duration: MOTION.duration.md,
          stagger: MOTION.stagger,
          ease: MOTION.ease.enter,
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function useCountTo(target: number, duration = MOTION.duration.lg): number {
  const [value, setValue] = useState(target);
  const objRef = useRef({ val: 0 });

  useGSAP(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setValue(target);
      return;
    }
    const tween = gsap.to(objRef.current, {
      val: target,
      duration,
      ease: MOTION.ease.enter,
      onUpdate: () => setValue(Math.round(objRef.current.val)),
    });
    return () => {
      tween.kill();
    };
  }, [target, duration]);

  return value;
}

/**
 * The Pulse motif: a quiet heartbeat trace.
 * Lies almost flat when healthy; sharper spike when alerting/jagged.
 */
export function DrawPulse({
  variant = 'calm',
  className = 'w-20 h-4',
  strokeColor = 'var(--primary)',
}: {
  variant?: 'calm' | 'active' | 'alert';
  className?: string;
  strokeColor?: string;
}) {
  const pathRef = useRef<SVGPathElement>(null);

  const d =
    variant === 'calm'
      ? 'M 2 10 L 28 10 L 33 7 L 38 13 L 43 9 L 47 10 L 78 10'
      : variant === 'alert'
        ? 'M 2 10 L 18 10 L 23 2 L 29 18 L 35 3 L 41 17 L 47 8 L 52 10 L 78 10'
        : 'M 2 10 L 22 10 L 27 4 L 33 16 L 39 6 L 44 10 L 78 10';

  useGSAP(
    () => {
      const el = pathRef.current;
      if (!el) return;
      const len = el.getTotalLength();
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          el,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: MOTION.duration.lg, ease: MOTION.ease.enter },
        );
      });
      return () => mm.revert();
    },
    { dependencies: [variant] },
  );

  return (
    <svg
      viewBox="0 0 80 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        ref={pathRef}
        d={d}
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
