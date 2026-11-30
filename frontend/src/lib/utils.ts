import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CHART_PALETTE = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
] as const;

export const motionContainerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

export const motionItemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
};

export function getInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCurrency(
  amount: number | null | undefined,
  maximumFractionDigits = 0
): string {
  const numeric = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
  }).format(numeric);
}

export function formatCompactCurrency(
  amount: number | null | undefined,
  preferredUnit?: 'Cr' | 'L'
): string {
  const numeric = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  if (preferredUnit === 'Cr' || (!preferredUnit && Math.abs(numeric) >= 10_000_000)) {
    return `₹${(numeric / 10_000_000).toFixed(2)}Cr`;
  }
  if (preferredUnit === 'L' || (!preferredUnit && Math.abs(numeric) >= 100_000)) {
    return `₹${(numeric / 100_000).toFixed(1)}L`;
  }
  return formatCurrency(numeric);
}

export function safeFormatDate(
  dateVal: string | Date | number | null | undefined,
  pattern: string,
  fallback = '—'
): string {
  if (dateVal === null || dateVal === undefined || dateVal === '') return fallback;
  try {
    const parsed = new Date(dateVal);
    if (Number.isNaN(parsed.getTime())) return fallback;
    return format(parsed, pattern);
  } catch {
    return fallback;
  }
}

export interface ApiErrorDetails {
  message: string;
  code?: string;
}

export function extractApiErrorDetails(err: unknown, fallback: string): ApiErrorDetails {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { message?: unknown; code?: unknown } } }).response;
    if (resp?.data && typeof resp.data.message === 'string' && resp.data.message.trim()) {
      return {
        message: resp.data.message,
        code: typeof resp.data.code === 'string' ? resp.data.code : undefined,
      };
    }
  }

  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return { message: fallback };

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { message?: unknown; code?: unknown };
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return {
          message: parsed.message,
          code: typeof parsed.code === 'string' ? parsed.code : undefined,
        };
      }
    }
  } catch {
    // Fall back to raw message below
  }

  return { message: raw };
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  return extractApiErrorDetails(err, fallback).message;
}

export type StatusBadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'success'
  | 'warning'
  | 'info'
  | 'primarySubtle'
  | 'muted'
  | 'outline';

const STATUS_VARIANT_MAP: Record<string, StatusBadgeVariant> = {
  paid: 'success',
  success: 'success',
  completed: 'success',
  approved: 'success',
  active: 'success',
  present: 'success',
  published: 'success',
  pass: 'success',
  verified: 'success',
  pending: 'warning',
  pending_approval: 'warning',
  partial: 'warning',
  ongoing: 'warning',
  reset_link_sent: 'info',
  upcoming: 'info',
  issued: 'info',
  submitted: 'info',
  theory: 'info',
  events: 'info',
  academic: 'primarySubtle',
  elective: 'primarySubtle',
  lab: 'secondary',
  project: 'warning',
  general: 'muted',
  due: 'destructive',
  overdue: 'destructive',
  failed: 'destructive',
  rejected: 'destructive',
  urgent: 'destructive',
  examination: 'destructive',
  fee: 'warning',
  absent: 'destructive',
  high: 'destructive',
  expired: 'muted',
  returned: 'muted',
  waived: 'secondary',
  refunded: 'secondary',
  evaluated: 'info',
  unpaid: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

export function resolveStatusBadgeVariant(status?: string | null): StatusBadgeVariant {
  if (!status) return 'muted';
  return STATUS_VARIANT_MAP[status.toLowerCase().trim()] ?? 'outline';
}
