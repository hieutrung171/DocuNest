'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface BarChartDatum {
  id: string;
  shortLabel: string;
  fullLabel: string;
  value: number;
  tooltipValue: string;
  accentColor?: string;
  onClick?: () => void;
}

interface AnimatedBarChartProps {
  items: BarChartDatum[];
  animationKey?: string;
}

/**
 * Converts a hex color (e.g. #0D9488) into a refined, soft-saturation vertical gradient
 * so per-subject bars match subject identity without harsh neon saturation.
 */
function buildSoftAccentGradient(hex?: string): string | undefined {
  if (!hex || !/^#([0-9a-fA-F]{6})$/.test(hex.trim())) {
    return undefined;
  }
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  // Top stop: gently lightened towards airy sky-white (+26%)
  const rTop = Math.min(255, Math.round(r + (255 - r) * 0.26));
  const gTop = Math.min(255, Math.round(g + (255 - g) * 0.26));
  const bTop = Math.min(255, Math.round(b + (255 - b) * 0.26));

  return `linear-gradient(180deg, rgba(${rTop}, ${gTop}, ${bTop}, 0.95) 0%, rgba(${r}, ${g}, ${b}, 0.92) 100%)`;
}

export const AnimatedBarChart: React.FC<AnimatedBarChartProps> = ({
  items,
  animationKey = 'default',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const maxCount = useMemo(
    () => Math.max(...items.map((item) => item.value), 4),
    [items]
  );

  return (
    <div className="h-52 pt-7 pb-1 flex flex-col justify-end relative select-none">
      {/* Subtle Horizontal Dashed Grid Lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-7 bottom-7 flex flex-col justify-between"
      >
        <div className="border-b border-dashed border-slate-200/75 dark:border-zinc-800" />
        <div className="border-b border-dashed border-slate-200/75 dark:border-zinc-800" />
        <div className="border-b border-slate-200/90 dark:border-zinc-800" />
      </div>

      <div
        key={animationKey}
        className="relative z-10 flex items-end justify-around gap-2.5 sm:gap-4 h-full px-1.5"
        onMouseLeave={() => setHoveredId(null)}
      >
        {items.map((item, idx) => {
          const isHovered = hoveredId === item.id;
          const isDimmed = hoveredId !== null && !isHovered;
          const heightPct =
            item.value === 0
              ? 6
              : Math.max(14, Math.round((item.value / maxCount) * 100));

          const customGradient =
            item.value > 0 ? buildSoftAccentGradient(item.accentColor) : undefined;

          // Prevent edge clipping for long subject names in tooltip
          const tooltipPosClass =
            idx === 0 && items.length > 2
              ? 'left-0 translate-x-0'
              : idx === items.length - 1 && items.length > 2
                ? 'right-0 translate-x-0'
                : 'left-1/2 -translate-x-1/2';

          const staggerDelay = prefersReducedMotion ? 0 : idx * 0.06;

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              onMouseEnter={() => setHoveredId(item.id)}
              onFocus={() => setHoveredId(item.id)}
              onBlur={() => setHoveredId(null)}
              aria-label={`${item.fullLabel}: ${item.tooltipValue}`}
              className={`group/bar relative flex-1 max-w-[70px] h-full flex flex-col items-center justify-end focus:outline-none transition-all duration-200 ${
                item.onClick ? 'cursor-pointer' : 'cursor-default'
              } ${
                isDimmed
                  ? 'opacity-[0.45]'
                  : isHovered
                    ? 'opacity-100 -translate-y-0.5'
                    : 'opacity-100'
              }`}
            >
              {/* Floating Full-Title Tooltip */}
              {isHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className={`pointer-events-none absolute -top-8 ${tooltipPosClass} z-30 px-3 py-1.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-800 dark:text-zinc-50 border border-white/10 shadow-lg whitespace-nowrap flex items-center gap-2`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: item.accentColor || '#38bdf8',
                    }}
                  />
                  <span className="text-[11px] font-medium text-zinc-200 max-w-[240px] truncate">
                    {item.fullLabel}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-500">·</span>
                  <span className="text-xs font-bold text-white tabular-nums">
                    {item.tooltipValue}
                  </span>
                </motion.div>
              )}

              {/* Column Track + Animated Bar */}
              <div className="w-full flex-1 flex flex-col items-center justify-end pb-1.5">
                <motion.span
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: staggerDelay + 0.14,
                    ease: 'easeOut',
                  }}
                  className={`text-[11px] font-mono font-semibold mb-1.5 tabular-nums transition-colors ${
                    isHovered
                      ? 'text-slate-900 dark:text-zinc-100'
                      : 'text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  {item.value}
                </motion.span>

                {/* Subtle Full-Height Background Track */}
                <div className="w-full max-w-[44px] flex-1 rounded-t-xl rounded-b-md bg-slate-100/70 dark:bg-zinc-800/45 flex items-end overflow-hidden">
                  <motion.div
                    style={{
                      height: `${heightPct}%`,
                      transformOrigin: 'bottom',
                      backgroundImage: customGradient,
                    }}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { scaleY: 0, opacity: 0.4 }
                    }
                    animate={{ scaleY: 1, opacity: 1 }}
                    transition={{
                      duration: 0.6,
                      delay: staggerDelay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`w-full rounded-t-xl transition-shadow duration-200 ${
                      item.value > 0
                        ? customGradient
                          ? 'shadow-sm group-hover/bar:brightness-105'
                          : 'bg-gradient-to-t from-blue-600 to-sky-400 dark:from-blue-600 dark:to-sky-400 shadow-sm group-hover/bar:from-blue-500 group-hover/bar:to-sky-300'
                        : 'bg-slate-200/85 dark:bg-zinc-700/70'
                    }`}
                  />
                </div>
              </div>

              {/* X-Axis Short Label */}
              <span
                className={`w-full text-[11px] truncate text-center leading-tight pt-1 transition-colors ${
                  isHovered
                    ? 'font-semibold text-slate-900 dark:text-zinc-100'
                    : 'font-medium text-slate-500 dark:text-zinc-400'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
