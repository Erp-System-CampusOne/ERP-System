import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  asCard?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Failed to load data',
  message = 'An error occurred while fetching information from the server. Please try again.',
  onRetry,
  retryLabel = 'Try Again',
  asCard = true,
  className,
}: ErrorStateProps) {
  const inner = (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center py-10 px-4',
        !asCard && className
      )}
    >
      <div className="p-3 rounded-2xl bg-destructive/10 text-destructive mb-3">
        <AlertTriangle className="w-7 h-7" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base sm:text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4 gap-2" onClick={onRetry}>
          <RefreshCw className="w-4 h-4" />
          {retryLabel}
        </Button>
      )}
    </div>
  );

  if (asCard) {
    return (
      <Card className={cn('border-2 border-destructive/30 bg-card', className)}>
        <CardContent className="p-0">{inner}</CardContent>
      </Card>
    );
  }

  return inner;
}
