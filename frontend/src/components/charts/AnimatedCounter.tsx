'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  value: number;
  durationMs?: number;
  formatter?: (val: number) => string;
  className?: string;
}

/**
 * Smooth count-up / interpolation number display using requestAnimationFrame.
 * Respects prefers-reduced-motion and preserves tabular-nums layout stability.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  durationMs = 460,
  formatter,
  className,
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(false);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      currentRef.current = target;
      setDisplayValue(target);
      mountedRef.current = true;
      return;
    }

    const from = mountedRef.current ? currentRef.current : 0;
    mountedRef.current = true;

    if (from === target) {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (target - from) * eased);

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplayValue(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const text = formatter
    ? formatter(displayValue)
    : Math.round(displayValue).toLocaleString();

  return <span className={className}>{text}</span>;
};
