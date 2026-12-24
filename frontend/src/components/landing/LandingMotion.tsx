'use client';

import React, { useState } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useReducedMotion,
  useMotionValue,
  useMotionTemplate,
} from 'framer-motion';
import { Check, X, Flame } from 'lucide-react';

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Ultra-slim 2px scroll progress indicator pinned at top of viewport.
 */
export const ScrollProgressBar: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const prefersReduced = useReducedMotion();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX: prefersReduced ? scrollYProgress : smoothProgress }}
      className="h-[2px] bg-neutral-900 dark:bg-white fixed top-0 left-0 right-0 z-[60] origin-left pointer-events-none"
    />
  );
};

interface InteractiveBentoQuizProps {
  question: string;
  options: { key: 'A' | 'B' | 'C'; label: string }[];
  correctKey: 'A' | 'B' | 'C';
  streakLabel: string;
}

/**
 * Interactive Quiz preview card for Bento Grid with spring selection feedback.
 */
export const InteractiveBentoQuiz: React.FC<InteractiveBentoQuizProps> = ({
  question,
  options,
  correctKey,
  streakLabel,
}) => {
  const prefersReduced = useReducedMotion();
  const [selected, setSelected] = useState<'A' | 'B' | 'C'>(correctKey);
  const [hasInteracted, setHasInteracted] = useState(false);

  const handleSelect = (key: 'A' | 'B' | 'C') => {
    setSelected(key);
    setHasInteracted(true);
  };

  return (
    <div className="rounded-xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-950">
      <div
        className={`p-3.5 space-y-2.5 ${
          prefersReduced
            ? ''
            : 'transition-transform duration-300 ease-out group-hover:scale-[1.03] will-change-transform'
        }`}
      >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{question}</p>
      </div>

      <div className="space-y-1.5 text-[11px]" role="radiogroup" aria-label={question}>
        {options.map((opt) => {
          const isSelected = selected === opt.key;
          const isCorrect = opt.key === correctKey;
          const isWrongSelection = isSelected && !isCorrect;
          const isCorrectInteractive = isSelected && isCorrect && hasInteracted;

          let rowStyle =
            'border-zinc-200/80 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-800 dark:hover:text-zinc-200';
          if (isWrongSelection) {
            rowStyle =
              'border-rose-500/60 dark:border-rose-400/50 bg-rose-50/70 dark:bg-rose-500/10 text-rose-800 dark:text-rose-200 font-medium';
          } else if (isCorrectInteractive) {
            rowStyle =
              'border-emerald-600/60 dark:border-emerald-400/50 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100 font-medium';
          } else if (isSelected) {
            rowStyle =
              'border-zinc-900 dark:border-zinc-200 bg-zinc-100/80 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 font-medium';
          }

          return (
            <motion.button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => handleSelect(opt.key)}
              whileHover={prefersReduced ? undefined : { x: 2 }}
              whileTap={prefersReduced ? undefined : { scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${rowStyle}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`font-mono text-[10px] shrink-0 ${
                    isSelected
                      ? 'font-semibold text-current'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {opt.key}
                </span>
                <span className="truncate">{opt.label}</span>
              </span>

              {isSelected && (
                <motion.span
                  key={`${opt.key}-${isCorrect ? 'ok' : 'err'}`}
                  initial={prefersReduced ? false : { scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    isWrongSelection
                      ? 'bg-rose-500 text-white'
                      : isCorrectInteractive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                  }`}
                >
                  {isWrongSelection ? (
                    <X size={10} strokeWidth={2.8} />
                  ) : (
                    <Check size={10} strokeWidth={2.8} />
                  )}
                </motion.span>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="pt-1.5 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
          <Flame size={12} className="text-amber-500 fill-amber-500/30" />
          <span>{streakLabel}</span>
        </span>
        <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
          {selected === correctKey ? '12 / 15' : '11 / 15'}
        </span>
      </div>
      </div>
    </div>
  );
};

interface SpotlightCtaBannerProps {
  children: React.ReactNode;
}

/**
 * Dark Final CTA Banner with scroll reveal (scale 0.96 -> 1) and subtle cursor radial spotlight.
 */
export const SpotlightCtaBanner: React.FC<SpotlightCtaBannerProps> = ({ children }) => {
  const prefersReduced = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const spotlightBg = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, rgba(255, 255, 255, 0.085), transparent 72%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
      onMouseMove={handleMouseMove}
      className="group relative overflow-hidden bg-zinc-950 text-white dark:bg-zinc-900 border border-zinc-800 rounded-2xl py-14 px-8 text-center"
    >
      {!prefersReduced && (
        <motion.div
          aria-hidden="true"
          style={{ background: spotlightBg }}
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
