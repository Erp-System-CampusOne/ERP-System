import React from 'react';
import { cn } from '@/lib/utils';
import { MotionPage, MotionSection } from '@/components/shared/MotionSection';

export type PageMaxWidth = '5xl' | '6xl' | '7xl';

const MAX_WIDTH_CLASS: Record<PageMaxWidth, string> = {
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
};

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ElementType;
  iconClassName?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  iconClassName = 'bg-primary text-primary-foreground',
  actions,
  badge,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col md:flex-row md:items-center md:justify-between gap-4',
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        {Icon && (
          <div className={cn('p-2.5 rounded-xl shrink-0 shadow-sm', iconClassName)}>
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-1 text-sm sm:text-base text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

interface PageShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ElementType;
  iconClassName?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  headerContent?: React.ReactNode;
  heroToneClassName?: string;
  maxWidth?: PageMaxWidth;
  children: React.ReactNode;
  contentClassName?: string;
}

export function PageShell({
  title,
  subtitle,
  icon,
  iconClassName,
  actions,
  badge,
  headerContent,
  heroToneClassName = 'from-primary/5 via-background to-background',
  maxWidth = '7xl',
  children,
  contentClassName,
}: PageShellProps) {
  const containerWidth = MAX_WIDTH_CLASS[maxWidth];

  return (
    <div className="min-h-screen bg-background">
      <div className={cn('border-b-2 border-border/60 bg-gradient-to-r', heroToneClassName)}>
        <div className={cn('mx-auto px-4 py-6 sm:py-8 md:px-6', containerWidth)}>
          <MotionPage className="space-y-5">
            <MotionSection>
              <PageHeader
                title={title}
                subtitle={subtitle}
                icon={icon}
                iconClassName={iconClassName}
                actions={actions}
                badge={badge}
              />
            </MotionSection>
            {headerContent && <MotionSection>{headerContent}</MotionSection>}
          </MotionPage>
        </div>
      </div>

      <div className={cn('mx-auto px-4 py-6 sm:py-8 md:px-6', containerWidth, contentClassName)}>
        {children}
      </div>
    </div>
  );
}
