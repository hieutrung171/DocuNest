import React from 'react';

export const DocumentViewerSkeleton: React.FC = () => {
  return (
    <div className="w-full h-full flex flex-col p-6 space-y-4 animate-pulse bg-canvas">
      {/* Page header skeleton */}
      <div className="h-8 bg-border-default rounded-md w-1/3"></div>
      <div className="h-4 bg-border-subtle rounded-md w-1/4"></div>

      {/* Content paragraphs */}
      <div className="space-y-3 pt-6">
        <div className="h-4 bg-border-subtle rounded w-full"></div>
        <div className="h-4 bg-border-subtle rounded w-11/12"></div>
        <div className="h-4 bg-border-subtle rounded w-4/5"></div>
        <div className="h-4 bg-border-subtle rounded w-9/12"></div>
      </div>

      {/* Simulated image/diagram box */}
      <div className="h-48 bg-border-default/70 rounded-xl w-full my-4"></div>

      <div className="space-y-3">
        <div className="h-4 bg-border-subtle rounded w-full"></div>
        <div className="h-4 bg-border-subtle rounded w-5/6"></div>
        <div className="h-4 bg-border-subtle rounded w-3/4"></div>
      </div>
    </div>
  );
};

export const SummarySkeleton: React.FC = () => {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-6 bg-border-default rounded w-1/2"></div>
        <div className="h-4 bg-border-subtle rounded w-full"></div>
        <div className="h-4 bg-border-subtle rounded w-4/5"></div>
      </div>

      <div className="space-y-3">
        <div className="h-5 bg-border-default rounded w-1/3"></div>
        <div className="h-14 bg-border-subtle/60 rounded-lg w-full"></div>
        <div className="h-14 bg-border-subtle/60 rounded-lg w-full"></div>
        <div className="h-14 bg-border-subtle/60 rounded-lg w-full"></div>
      </div>
    </div>
  );
};

export const ChatSkeleton: React.FC = () => {
  return (
    <div className="p-6 space-y-4 animate-pulse">
      <div className="flex gap-3 items-start">
        <div className="w-8 h-8 rounded-full bg-border-default shrink-0"></div>
        <div className="space-y-2 flex-1">
          <div className="h-4 bg-border-subtle rounded w-3/4"></div>
          <div className="h-4 bg-border-subtle rounded w-1/2"></div>
        </div>
      </div>

      <div className="flex gap-3 items-start justify-end">
        <div className="space-y-2 w-2/3">
          <div className="h-12 bg-primary-subtle rounded-xl w-full"></div>
        </div>
      </div>
    </div>
  );
};

export const QuizSkeleton: React.FC = () => {
  return (
    <div className="p-6 space-y-4 animate-pulse">
      <div className="h-5 bg-border-default rounded w-1/4"></div>
      <div className="h-6 bg-border-default rounded w-4/5"></div>
      <div className="space-y-2.5 pt-2">
        <div className="h-12 bg-border-subtle rounded-xl w-full"></div>
        <div className="h-12 bg-border-subtle rounded-xl w-full"></div>
        <div className="h-12 bg-border-subtle rounded-xl w-full"></div>
        <div className="h-12 bg-border-subtle rounded-xl w-full"></div>
      </div>
    </div>
  );
};

export const FlashcardSkeleton: React.FC = () => {
  return (
    <div className="p-6 flex flex-col items-center justify-center space-y-4 animate-pulse">
      <div className="h-4 bg-border-subtle rounded w-1/3"></div>
      <div className="w-full max-w-md h-64 bg-border-default/60 rounded-2xl"></div>
      <div className="flex gap-3 w-full max-w-md">
        <div className="h-10 bg-border-subtle rounded-lg flex-1"></div>
        <div className="h-10 bg-border-subtle rounded-lg flex-1"></div>
        <div className="h-10 bg-border-subtle rounded-lg flex-1"></div>
      </div>
    </div>
  );
};
