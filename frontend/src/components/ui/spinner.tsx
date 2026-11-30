import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const SPINNER_SIZES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-10 w-10',
} as const;

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  size?: keyof typeof SPINNER_SIZES;
}

function Spinner({ size = 'md', className, ...props }: SpinnerProps) {
  return (
    <Loader2
      className={cn('animate-spin text-primary shrink-0', SPINNER_SIZES[size], className)}
      aria-hidden="true"
      {...props}
    />
  );
}

function PageLoader({
  label = 'Loading...',
  fullScreen = false,
  className,
}: {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-muted-foreground',
        fullScreen ? 'min-h-screen' : 'min-h-[300px] py-12',
        className
      )}
      role="status"
      aria-live="polite"
    >
      <Spinner size="lg" />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
}

export { Spinner, PageLoader };
