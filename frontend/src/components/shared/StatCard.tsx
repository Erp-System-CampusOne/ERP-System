import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type StatTrend =
  | { value: number; positive: boolean }
  | 'up'
  | 'down';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ElementType;
  iconBgClassName?: string;
  color?: string;
  trend?: StatTrend;
  valueClassName?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  iconBgClassName,
  color = 'bg-primary text-primary-foreground',
  trend,
  valueClassName,
  className,
}: StatCardProps) {
  const pillStyle = iconBgClassName || color;
  const usesExplicitText = /\btext-/.test(pillStyle);

  return (
    <Card
      className={cn(
        'border-2 border-border/60 bg-card transition-all duration-200 hover:border-primary/30 hover:shadow-md',
        className
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <div
            className={cn(
              'p-2.5 rounded-xl shrink-0',
              pillStyle,
              !usesExplicitText && 'text-white'
            )}
          >
            <Icon className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span
            className={cn(
              'font-display text-3xl font-bold tracking-tight tabular-nums',
              valueClassName
            )}
          >
            {value}
          </span>
          {trend && (
            <span
              className={cn(
                'text-sm font-medium',
                trend === 'up' || (typeof trend === 'object' && trend.positive)
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-destructive'
              )}
            >
              {trend === 'up'
                ? '↑'
                : trend === 'down'
                  ? '↓'
                  : `${trend.positive ? '↑' : '↓'} ${Math.abs(trend.value)}%`}
            </span>
          )}
        </div>
        {subtext && <p className="mt-1.5 text-xs text-muted-foreground">{subtext}</p>}
      </CardContent>
    </Card>
  );
}
