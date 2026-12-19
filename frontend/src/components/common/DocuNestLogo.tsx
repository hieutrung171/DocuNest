'use client';

import React from 'react';

export interface DocuNestLogoProps {
  variant?: 'mark' | 'full';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const SIZE_CONFIG = {
  sm: {
    iconSize: 30,
    gapClass: 'gap-2',
    titleClass: 'text-base',
  },
  md: {
    iconSize: 36,
    gapClass: 'gap-2.5',
    titleClass: 'text-[15px]',
  },
  lg: {
    iconSize: 44,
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
  className = '',
  wordmarkClassName = 'text-text-primary',
}) => {
  const { iconSize, gapClass, titleClass } = SIZE_CONFIG[size];

  const mark = (
    <img
      src="/brand/docunest-mark.png"
      alt="DocuNest"
      width={iconSize}
      height={iconSize}
      className="shrink-0 object-contain select-none"
    />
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
          Docu<span className="text-amber-600 dark:text-amber-400">Nest</span>
        </span>
      </span>
    </span>
  );
};
