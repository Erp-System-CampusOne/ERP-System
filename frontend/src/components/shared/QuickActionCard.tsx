import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface QuickActionCardProps {
  href: string;
  icon: React.ElementType;
  label: string;
  description: string;
  iconBgClassName?: string;
  badge?: string;
  className?: string;
}

export function QuickActionCard({
  href,
  icon: Icon,
  label,
  description,
  iconBgClassName = 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground',
  badge,
  className,
}: QuickActionCardProps) {
  const hasExplicitText = /\btext-/.test(iconBgClassName);

  return (
    <Link
      to={href}
      className={cn(
        'group flex items-center gap-4 p-4 rounded-xl border-2 border-border/60 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200',
        className
      )}
    >
      <div
        className={cn(
          'p-3 rounded-xl shrink-0 transition-colors',
          iconBgClassName,
          !hasExplicitText && 'text-white'
        )}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-foreground truncate">{label}</p>
          {badge && (
            <Badge variant="primarySubtle" className="text-[10px]">
              {badge}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate">{description}</p>
      </div>
      <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
    </Link>
  );
}
