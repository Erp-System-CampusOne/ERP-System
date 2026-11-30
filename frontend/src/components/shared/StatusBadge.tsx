import React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn, resolveStatusBadgeVariant, type StatusBadgeVariant } from '@/lib/utils';

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant'> {
  status?: string | null;
  variant?: StatusBadgeVariant;
  label?: string;
}

export function StatusBadge({
  status,
  variant,
  label,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  const resolvedVariant = variant ?? resolveStatusBadgeVariant(status);
  const displayText =
    children ??
    label ??
    (status ? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—');

  return (
    <Badge variant={resolvedVariant} className={cn(className)} {...props}>
      {displayText}
    </Badge>
  );
}
