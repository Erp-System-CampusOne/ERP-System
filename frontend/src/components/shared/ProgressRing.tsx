import React from 'react';
import { cn } from '@/lib/utils';

const RING_DIMENSIONS = {
  sm: { box: 'w-20 h-20', stroke: 6, text: 'text-sm' },
  md: { box: 'w-24 h-24', stroke: 7, text: 'text-xl' },
  lg: { box: 'w-28 h-28', stroke: 8, text: 'text-2xl' },
} as const;

export interface ProgressRingProps {
  percentage: number;
  size?: keyof typeof RING_DIMENSIONS;
  sublabel?: string;
  className?: string;
}

export function ProgressRing({
  percentage,
  size = 'lg',
  sublabel,
  className,
}: ProgressRingProps) {
  const safePct = Math.min(100, Math.max(0, Number.isFinite(percentage) ? percentage : 0));
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (safePct / 100) * circumference;
  const toneColor =
    safePct >= 75
      ? 'text-emerald-600 dark:text-emerald-400'
      : safePct >= 65
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-destructive';
  const dims = RING_DIMENSIONS[size];

  return (
    <div className={cn('relative shrink-0', dims.box, className)}>
      <svg className={cn(dims.box, '-rotate-90')} viewBox="0 0 100 100" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="currentColor"
          strokeWidth={dims.stroke}
          className="text-muted/30"
        />
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="currentColor"
          strokeWidth={dims.stroke}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className={cn('transition-all duration-700', toneColor)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('font-display font-bold tabular-nums', dims.text, toneColor)}>
          {Math.round(safePct)}%
        </span>
        {sublabel && <span className="text-[11px] text-muted-foreground">{sublabel}</span>}
      </div>
    </div>
  );
}
