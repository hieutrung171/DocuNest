'use client';

import React, { useId } from 'react';

export interface DocuNestLogoProps {
  variant?: 'mark' | 'full';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const SIZE_CONFIG = {
  sm: {
    iconSize: 28,
    gapClass: 'gap-2',
    titleClass: 'text-base',
  },
  md: {
    iconSize: 32,
    gapClass: 'gap-2.5',
    titleClass: 'text-sm',
  },
  lg: {
    iconSize: 40,
    gapClass: 'gap-3',
    titleClass: 'text-xl',
  },
} as const;

/**
 * Reusable DocuNest brand mark and horizontal lockup component.
 */
export const DocuNestLogo: React.FC<DocuNestLogoProps> = ({
  variant = 'full',
  size = 'md',
  showTagline = false,
  className = '',
  wordmarkClassName = 'text-text-primary',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgGradientId = `dn-bg-${uid}`;
  const sparkGradientId = `dn-spark-${uid}`;
  const { iconSize, gapClass, titleClass } = SIZE_CONFIG[size];

  const mark = (
    <svg
      width={iconSize}
      height={iconSize}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 shadow-xs rounded-[25%]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={bgGradientId}
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="50%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient
          id={sparkGradientId}
          x1="31.3"
          y1="7.3"
          x2="41.7"
          y2="17.7"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${bgGradientId})`} />
      <rect
        x="2.5"
        y="2.5"
        width="43"
        height="43"
        rx="11.5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1"
      />
      <rect x="13" y="8.5" width="18" height="20" rx="3.2" fill="#99F6E4" fillOpacity="0.45" />
      <path
        d="M18 11H27.2L33 16.8V28.5C33 30.16 31.66 31.5 30 31.5H18C16.34 31.5 15 30.16 15 28.5V14C15 12.34 16.34 11 18 11Z"
        fill="#FFFFFF"
      />
      <path d="M27.2 11V15.2C27.2 16.08 27.92 16.8 28.8 16.8H33L27.2 11Z" fill="#CCFBF1" />
      <rect x="18.5" y="19" width="9" height="2.2" rx="1.1" fill="#0D9488" />
      <rect x="18.5" y="23.5" width="11" height="2.2" rx="1.1" fill="#0D9488" fillOpacity="0.55" />
      <path
        d="M9.5 25.5C11.2 33.2 16.8 37.2 24 37.2C31.2 37.2 36.8 33.2 38.5 25.5"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14.5 37.8C17.3 40 20.5 41.2 24 41.2C27.5 41.2 30.7 40 33.5 37.8"
        stroke="#99F6E4"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.9"
        fill="none"
      />
      <path
        d="M36.5 7.3C36.9 10.4 38.6 12.1 41.7 12.5C38.6 12.9 36.9 14.6 36.5 17.7C36.1 14.6 34.4 12.9 31.3 12.5C34.4 12.1 36.1 10.4 36.5 7.3Z"
        fill={`url(#${sparkGradientId})`}
      />
    </svg>
  );

  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`.trim()}>
        {mark}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${gapClass} min-w-0 ${className}`.trim()}>
      {mark}
      <span className="truncate leading-none">
        <span className={`font-bold ${titleClass} tracking-tight block ${wordmarkClassName}`.trim()}>
          Docu<span className="text-primary">Nest</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-semibold text-primary uppercase tracking-wider leading-tight block mt-0.5">
            AI Workspace
          </span>
        )}
      </span>
    </span>
  );
};
