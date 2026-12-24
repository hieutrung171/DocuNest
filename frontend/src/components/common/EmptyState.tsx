import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: LucideIcon;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon: ActionIcon,
}) => {
  return (
    <div className="w-full flex flex-col items-center justify-center py-14 px-6 text-center rounded-2xl border border-dashed border-border-default bg-surface/60 my-4">
      <div className="w-12 h-12 rounded-xl border border-border-default bg-canvas text-zinc-400 flex items-center justify-center mb-4">
        <Icon size={22} strokeWidth={1.6} />
      </div>
      <h3 className="text-base font-semibold text-text-primary mb-1.5">{title}</h3>
      <p className="text-sm text-text-muted max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="h-10 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          {ActionIcon && <ActionIcon size={16} />}
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};
