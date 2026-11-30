import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-destructive/30 bg-destructive/15 text-destructive',
        success: 'border-success/30 bg-success/15 text-emerald-700 dark:text-emerald-400',
        warning: 'border-warning/30 bg-warning/15 text-amber-700 dark:text-amber-400',
        info: 'border-info/30 bg-info/15 text-sky-700 dark:text-sky-400',
        primarySubtle: 'border-primary/25 bg-primary/10 text-primary',
        muted: 'border-border bg-muted text-muted-foreground',
        outline: 'border-border text-foreground bg-background',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
