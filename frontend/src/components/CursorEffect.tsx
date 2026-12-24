'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CURSOR_EFFECT_EVENT,
  getCursorEffectEnabled,
} from '@/lib/clientPreferences';

interface TrailPoint {
  x: number;
  y: number;
  createdAt: number;
}

interface MicroSpark {
  originX: number;
  originY: number;
  angle: number;
  maxDist: number;
  baseLen: number;
  createdAt: number;
  isAmber: boolean;
}

const MAX_TRAIL_POINTS = 16;
const TRAIL_LIFETIME_MS = 200;
const SPARK_LIFETIME_MS = 320;
const SPARK_COUNT = 8;

function isDarkTheme(): boolean {
  const root = document.documentElement;
  return root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark';
}

export const CursorEffect: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState<boolean>(true);

  useEffect(() => {
    setEnabled(getCursorEffectEnabled());

    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setEnabled(custom.detail);
      } else {
        setEnabled(getCursorEffectEnabled());
      }
    };

    const handleStorage = () => {
      setEnabled(getCursorEffectEnabled());
    };

    window.addEventListener(CURSOR_EFFECT_EVENT, handleToggle);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CURSOR_EFFECT_EVENT, handleToggle);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const coarseQuery = window.matchMedia('(pointer: coarse)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (coarseQuery.matches || reducedMotionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();

    let trail: TrailPoint[] = [];
    let sparks: MicroSpark[] = [];
    let rafId: number | null = null;

    const renderFrame = (now: number) => {
      rafId = null;

      // Expire finished trail points & sparks
      trail = trail.filter((pt) => now - pt.createdAt < TRAIL_LIFETIME_MS);
      sparks = sparks.filter((sp) => now - sp.createdAt < SPARK_LIFETIME_MS);

      ctx.clearRect(0, 0, width, height);

      if (trail.length === 0 && sparks.length === 0) {
        return;
      }

      const dark = isDarkTheme();

      // 1. Draw Fluid Ink Trail (tapered quadratic curve)
      if (trail.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const count = trail.length;
        for (let i = 1; i < count; i++) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const next = i + 1 < count ? trail[i + 1] : curr;

          const startX = i === 1 ? prev.x : (prev.x + curr.x) * 0.5;
          const startY = i === 1 ? prev.y : (prev.y + curr.y) * 0.5;
          const endX = i + 1 < count ? (curr.x + next.x) * 0.5 : curr.x;
          const endY = i + 1 < count ? (curr.y + next.y) * 0.5 : curr.y;

          const posRatio = i / (count - 1);
          const lifeRatio = Math.max(0, 1 - (now - curr.createdAt) / TRAIL_LIFETIME_MS);
          const strength = posRatio * lifeRatio;

          if (strength <= 0.01) continue;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(curr.x, curr.y, endX, endY);
          ctx.lineWidth = Math.max(0.25, 2.5 * strength);
          ctx.strokeStyle = dark
            ? `rgba(244, 244, 245, ${(0.28 * strength).toFixed(3)})`
            : `rgba(24, 24, 27, ${(0.22 * strength).toFixed(3)})`;
          ctx.stroke();
        }
      }

      // 2. Draw Micro Spark Burst (7-8 ultra-thin radial dashes)
      if (sparks.length > 0) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.5;

        for (const sp of sparks) {
          const progress = Math.min(1, (now - sp.createdAt) / SPARK_LIFETIME_MS);
          const eased = 1 - Math.pow(1 - progress, 3); // cubic ease-out
          const alpha = 1 - progress;
          if (alpha <= 0.01) continue;

          const headDist = 4 + sp.maxDist * eased;
          const segLen = sp.baseLen * (1 - progress * 0.55);
          const tailDist = Math.max(2, headDist - segLen);

          const cos = Math.cos(sp.angle);
          const sin = Math.sin(sp.angle);

          ctx.beginPath();
          ctx.moveTo(sp.originX + cos * tailDist, sp.originY + sin * tailDist);
          ctx.lineTo(sp.originX + cos * headDist, sp.originY + sin * headDist);

          if (sp.isAmber) {
            ctx.strokeStyle = `rgba(245, 158, 11, ${(0.72 * alpha).toFixed(3)})`;
          } else {
            ctx.strokeStyle = dark
              ? `rgba(244, 244, 245, ${(0.62 * alpha).toFixed(3)})`
              : `rgba(24, 24, 27, ${(0.52 * alpha).toFixed(3)})`;
          }
          ctx.stroke();
        }
      }

      // Continue loop while anything is still visible
      if (trail.length > 0 || sparks.length > 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const scheduleRender = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      const last = trail[trail.length - 1];

      // Avoid stacking identical coordinates; break jump if pointer re-entered far away
      if (last) {
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 2) return;
        if (distSq > 260 * 260) {
          trail = [];
        }
      }

      trail.push({ x: e.clientX, y: e.clientY, createdAt: now });
      if (trail.length > MAX_TRAIL_POINTS) {
        trail.splice(0, trail.length - MAX_TRAIL_POINTS);
      }
      scheduleRender();
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const now = performance.now();
      const baseAngle = Math.random() * Math.PI * 2;
      const amberIdxA = Math.floor(Math.random() * SPARK_COUNT);
      const amberIdxB = (amberIdxA + Math.floor(SPARK_COUNT / 2)) % SPARK_COUNT;

      for (let i = 0; i < SPARK_COUNT; i++) {
        const angle =
          baseAngle +
          (i / SPARK_COUNT) * Math.PI * 2 +
          (Math.random() - 0.5) * 0.24;
        sparks.push({
          originX: e.clientX,
          originY: e.clientY,
          angle,
          maxDist: 17 + Math.random() * 9,
          baseLen: 5.5 + Math.random() * 2.5, // 5.5px - 8px
          createdAt: now,
          isAmber: i === amberIdxA || i === amberIdxB,
        });
      }
      scheduleRender();
    };

    const handleClearTrail = () => {
      trail = [];
      scheduleRender();
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleClearTrail, { passive: true });
    window.addEventListener('blur', handleClearTrail);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      document.documentElement.removeEventListener('mouseleave', handleClearTrail);
      window.removeEventListener('blur', handleClearTrail);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999]"
    />
  );
};
