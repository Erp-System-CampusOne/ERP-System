import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ElementType;
  action?: {
    label: string;
    onClick: () => void;
    icon?: React.ElementType;
  };
  asCard?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  asCard = false,
  className,
}: EmptyStateProps) {
  const ActionIcon = action?.icon;
  const inner = (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-12 px-4',
        !asCard && className
      )}
    >
      <div className="p-3.5 rounded-2xl bg-muted/60 text-muted-foreground mb-4">
        <Icon className="w-8 h-8" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      )}
      {action && (
        <Button className="mt-5 gap-2" onClick={action.onClick}>
          {ActionIcon && <ActionIcon className="w-4 h-4" />}
          {action.label}
        </Button>
      )}
    </div>
  );

  if (asCard) {
    return (
      <Card className={cn('border-2 border-border/60 border-dashed bg-card', className)}>
        <CardContent className="p-0">{inner}</CardContent>
      </Card>
    );
  }

  return inner;
}
