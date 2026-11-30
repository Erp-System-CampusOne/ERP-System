import React from 'react';

export interface ChartTooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string;
  valueFormatter?: (value: number | string, name?: string) => string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-popover text-popover-foreground border-2 border-border rounded-lg p-3 shadow-lg">
      {label && <p className="font-body text-sm font-semibold mb-1">{label}</p>}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => {
          const val = entry.value ?? '';
          const formatted = valueFormatter ? valueFormatter(val, entry.name) : String(val);
          return (
            <p
              key={`${entry.name || 'series'}-${idx}`}
              className="font-body text-xs sm:text-sm flex items-center gap-2"
            >
              {entry.color && (
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                  aria-hidden="true"
                />
              )}
              <span className="text-muted-foreground">{entry.name}:</span>
              <span className="font-semibold text-foreground tabular-nums">{formatted}</span>
            </p>
          );
        })}
      </div>
    </div>
  );
}
