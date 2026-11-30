import React, { useState } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface CredentialField {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface CredentialsResultCardProps {
  title: string;
  subtitle?: string;
  fields: CredentialField[];
  copyText?: string;
  footerAction?: React.ReactNode;
  onDone?: () => void;
  doneLabel?: string;
  className?: string;
}

export function CredentialsResultCard({
  title,
  subtitle,
  fields,
  copyText,
  footerAction,
  onDone,
  doneLabel = 'Done',
  className,
}: CredentialsResultCardProps) {
  const [copied, setCopied] = useState(false);

  const resolvedCopyText =
    copyText ?? fields.map((f) => `${f.label}: ${f.value}`).join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedCopyText);
      setCopied(true);
      toast.success('Credentials copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy credentials to clipboard');
    }
  };

  return (
    <div className={cn('space-y-4 py-3', className)}>
      <div className="bg-success/10 text-emerald-700 dark:text-emerald-400 border border-success/30 p-4 rounded-xl flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-sm">{title}</p>
          {subtitle && <p className="text-xs opacity-90">{subtitle}</p>}
        </div>
      </div>

      <div className="space-y-3 bg-muted/50 p-4 rounded-xl border border-border">
        {fields.map((field) => (
          <div key={field.label} className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">{field.label}</Label>
            <p
              className={cn(
                'font-mono text-sm break-all',
                field.highlight
                  ? 'font-bold text-primary'
                  : 'font-medium text-foreground'
              )}
            >
              {field.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        {footerAction || <span />}
        <div className="flex items-center gap-2 ml-auto">
          <Button type="button" variant="outline" onClick={handleCopy} className="gap-2">
            {copied ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            {copied ? 'Copied' : 'Copy Credentials'}
          </Button>
          {onDone && (
            <Button type="button" onClick={onDone}>
              {doneLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
