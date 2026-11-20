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
    <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-border-default bg-surface/50 my-6">
      <div className="w-14 h-14 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-4 shadow-sm ring-8 ring-primary-500/5">
        <Icon size={28} strokeWidth={1.75} />
      </div>
      <h3 className="text-base font-semibold text-text-primary mb-1.5">{title}</h3>
      <p className="text-sm text-text-muted max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn btn-primary inline-flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-md transition-all duration-fast"
        >
          {ActionIcon && <ActionIcon size={16} />}
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};
