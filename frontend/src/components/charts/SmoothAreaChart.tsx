'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface AreaChartDatum {
  key: string;
  shortLabel: string;
  tooltipTitle: string;
  tooltipValue: string;
  value: number;
  pointBadge?: string;
}

interface SmoothAreaChartProps {
  data: AreaChartDatum[];
  uniqueId: string;
  animationKey?: string;
  ariaLabel: string;
  yUnit?: string;
  minYMax?: number;
  yStepRound?: number;
  denseMode?: boolean;
}

/**
 * Fritsch–Carlson monotone cubic spline converted to SVG cubic Bezier segments.
 * Produces silky curves through rising/falling points while strictly preventing
 * overshoot below the 0 baseline.
 */
function buildMonotoneCubicPath(pts: Array<{ x: number; y: number }>): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (n === 2) {
    const midX = ((pts[0].x + pts[1].x) / 2).toFixed(2);
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} C ${midX} ${pts[0].y.toFixed(2)}, ${midX} ${pts[1].y.toFixed(2)}, ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
  }

  const dx: number[] = new Array(n - 1);
  const dy: number[] = new Array(n - 1);
  const slopes: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-6, pts[i + 1].x - pts[i].x);
    dy[i] = pts[i + 1].y - pts[i].y;
    slopes[i] = dy[i] / dx[i];
  }

  const tangents: number[] = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    const m0 = slopes[i - 1];
    const m1 = slopes[i];
    if (m0 * m1 <= 0) {
      tangents[i] = 0;
    } else {
      const w0 = 2 * dx[i] + dx[i - 1];
      const w1 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w0 + w1) / (w0 / m0 + w1 / m1);
    }
  }

  // Enforce Fritsch-Carlson monotonicity bound
  for (let i = 0; i < n - 1; i++) {
    const m = slopes[i];
    if (Math.abs(m) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m;
      const b = tangents[i + 1] / m;
      const hypot = Math.hypot(a, b);
      if (hypot > 3) {
        const scale = 3 / hypot;
        tangents[i] = scale * a * m;
        tangents[i + 1] = scale * b * m;
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const seg = dx[i] / 3;
    const cp1x = p0.x + seg;
    const cp1y = p0.y + tangents[i] * seg;
    const cp2x = p1.x - seg;
    const cp2y = p1.y - tangents[i + 1] * seg;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }

  return d;
}

export const SmoothAreaChart: React.FC<SmoothAreaChartProps> = ({
  data,
  uniqueId,
  animationKey = 'default',
  ariaLabel,
  yUnit = '',
  minYMax = 4,
  yStepRound = 2,
  denseMode = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const geom = useMemo(() => {
    const width = 560;
    const height = 212;
    const padLeft = 38;
    const padRight = 18;
    const padTop = 24;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const baselineY = padTop + plotH;

    const rawMax = Math.max(...data.map((d) => d.value), 0);
    const step = Math.max(2, yStepRound);
    const yMax =
      rawMax < minYMax
        ? minYMax
        : Math.ceil(rawMax / step) * step;

    const pts = data.map((item, idx) => {
      const ratioX = data.length > 1 ? idx / (data.length - 1) : 0.5;
      const x = padLeft + ratioX * plotW;
      const y = baselineY - (Math.min(item.value, yMax) / Math.max(yMax, 1)) * plotH;
      return { ...item, x, y, idx };
    });

    const linePath = buildMonotoneCubicPath(pts);
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${pts[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
        : '';

    const yTicks = [0, Math.round(yMax / 2), yMax];

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      baselineY,
      yMax,
      yTicks,
      pts,
      linePath,
      areaPath,
    };
  }, [data, minYMax, yStepRound]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || geom.pts.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * geom.width;
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < geom.pts.length; i++) {
      const dist = Math.abs(geom.pts[i].x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    if (hoveredIdx !== nearest) {
      setHoveredIdx(nearest);
    }
  };

  const activePt = hoveredIdx !== null ? geom.pts[hoveredIdx] : null;
  const clampedTooltipLeftPct = activePt
    ? Math.min(89, Math.max(11, (activePt.x / geom.width) * 100))
    : 50;

  const strokeGradId = `${uniqueId}-stroke-grad`;
  const areaGradId = `${uniqueId}-area-grad`;

  return (
    <div
      className="relative w-full pt-2 select-none"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      {/* Floating Tooltip */}
      {activePt && (
        <motion.div
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            left: `${clampedTooltipLeftPct}%`,
          }}
          transition={{
            left: { type: 'spring', stiffness: 440, damping: 34, mass: 0.55 },
            opacity: { duration: 0.14 },
            y: { duration: 0.14 },
          }}
          style={{ left: `${clampedTooltipLeftPct}%` }}
          className="pointer-events-none absolute -top-2 z-20 -translate-x-1/2 px-3 py-1.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-800 dark:text-zinc-50 border border-white/10 shadow-lg whitespace-nowrap flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
          <span className="text-[11px] font-medium text-zinc-300 tabular-nums">
            {activePt.tooltipTitle}
          </span>
          <span className="text-zinc-600 dark:text-zinc-500">·</span>
          <span className="text-xs font-bold text-white tabular-nums">
            {activePt.tooltipValue}
          </span>
        </motion.div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${geom.width} ${geom.height}`}
        onMouseMove={handleMouseMove}
        className="w-full h-52 overflow-visible cursor-crosshair"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          {/* userSpaceOnUse guarantees horizontal flat lines (all 0s) still render the stroke gradient */}
          <linearGradient
            id={strokeGradId}
            gradientUnits="userSpaceOnUse"
            x1={geom.padLeft}
            y1={0}
            x2={geom.width - geom.padRight}
            y2={0}
          >
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>

          <linearGradient
            id={areaGradId}
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={geom.padTop}
            x2={0}
            y2={geom.baselineY}
          >
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.23" />
            <stop offset="68%" stopColor="#2563EB" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Dashed Grid Lines + Y-Axis Labels (No hard vertical axis line) */}
        {geom.yTicks.map((tickVal) => {
          const y =
            geom.baselineY -
            (tickVal / Math.max(geom.yMax, 1)) * geom.plotH;
          return (
            <g key={tickVal}>
              <line
                x1={geom.padLeft}
                y1={y}
                x2={geom.width - geom.padRight}
                y2={y}
                strokeDasharray="3 3"
                className="stroke-slate-200/75 dark:stroke-zinc-800"
                strokeWidth={1}
              />
              <text
                x={geom.padLeft - 9}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 dark:fill-zinc-500 text-[10px] font-mono tabular-nums"
              >
                {tickVal}
                {yUnit}
              </text>
            </g>
          );
        })}

        {/* Animated Area + Line + Dots keyed by animationKey */}
        <g key={`${uniqueId}-${animationKey}`}>
          {geom.areaPath && (
            <motion.path
              d={geom.areaPath}
              fill={`url(#${areaGradId})`}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
            />
          )}

          {geom.linePath && (
            <motion.path
              d={geom.linePath}
              fill="none"
              stroke={`url(#${strokeGradId})`}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={
                prefersReducedMotion
                  ? false
                  : { pathLength: 0, opacity: 0.45 }
              }
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                pathLength: {
                  duration: 0.72,
                  ease: [0.22, 1, 0.36, 1],
                },
                opacity: { duration: 0.2 },
              }}
            />
          )}

          {/* Vertical Dashed Crosshair on Hover */}
          {activePt && (
            <line
              x1={activePt.x}
              y1={geom.padTop - 4}
              x2={activePt.x}
              y2={geom.baselineY}
              strokeDasharray="3 3"
              className="stroke-sky-500/55 dark:stroke-sky-400/50"
              strokeWidth={1.25}
            />
          )}

          {/* Data Points & X-Axis Tick Labels */}
          {geom.pts.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            const showXLabel =
              !denseMode ||
              idx === 0 ||
              idx === geom.pts.length - 1 ||
              idx % 5 === 0;
            const showDot = !denseMode || isHovered || pt.value > 0;
            const dotDelay = prefersReducedMotion
              ? 0
              : 0.16 +
                (idx / Math.max(geom.pts.length - 1, 1)) * 0.46;

            return (
              <g key={pt.key}>
                {showXLabel && (
                  <text
                    x={pt.x}
                    y={geom.height - 6}
                    textAnchor="middle"
                    className={`text-[10px] font-medium transition-colors ${
                      isHovered
                        ? 'fill-slate-900 dark:fill-zinc-100 font-semibold'
                        : 'fill-slate-400 dark:fill-zinc-500'
                    }`}
                  >
                    {pt.shortLabel}
                  </text>
                )}

                {showDot && (
                  <g transform={`translate(${pt.x}, ${pt.y})`}>
                    {/* Soft Halo Ring when Hovered */}
                    {isHovered && (
                      <motion.circle
                        cx={0}
                        cy={0}
                        r={10}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="fill-sky-500/20 dark:fill-sky-400/25"
                      />
                    )}

                    <motion.circle
                      cx={0}
                      cy={0}
                      r={isHovered ? 5 : denseMode ? 3.2 : 4}
                      strokeWidth={isHovered ? 2.5 : 2.1}
                      initial={
                        prefersReducedMotion
                          ? false
                          : { scale: 0, opacity: 0 }
                      }
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        duration: 0.28,
                        delay: dotDelay,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="fill-white dark:fill-zinc-900 stroke-sky-500 dark:stroke-sky-400"
                    />
                  </g>
                )}

                {!denseMode && pt.pointBadge && !isHovered && (
                  <motion.text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25, delay: dotDelay + 0.08 }}
                    className="fill-sky-700 dark:fill-sky-300 text-[10px] font-semibold font-mono tabular-nums"
                  >
                    {pt.pointBadge}
                  </motion.text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
