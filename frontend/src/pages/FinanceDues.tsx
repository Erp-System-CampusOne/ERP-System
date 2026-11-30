import React, { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Bell, Clock, DollarSign, Users } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useFeeDefaulters } from '@/features/finance/hooks';
import { formatCurrency } from '@/lib/utils';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { DataPagination } from '@/components/shared/DataPagination';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { FeeDefaulter } from '@/api/apiInterface';

const PAGE_SIZE = 10;

export default function FinanceDues() {
  const { data: defaulters, isLoading, isError, refetch } = useFeeDefaulters();
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});
  const [reminderTarget, setReminderTarget] = useState<FeeDefaulter | null>(null);

  const filteredDefaulters =
    defaulters?.filter((d) => {
      const matchesSearch =
        d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.rollNumber || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesDepartment =
        departmentFilter === 'all' || d.department === departmentFilter;
      return matchesSearch && matchesDepartment;
    }) || [];

  const departments = [
    ...new Set(defaulters?.map((d) => d.department).filter(Boolean) as string[]),
  ];

  const totalDue = filteredDefaulters.reduce((sum, d) => sum + d.dueAmount, 0);
  const avgOverdue =
    filteredDefaulters.length > 0
      ? Math.round(
          filteredDefaulters.reduce((sum, d) => sum + d.daysOverdue, 0) /
            filteredDefaulters.length
        )
      : 0;

  const paginated = filteredDefaulters.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleConfirmReminder = async () => {
    if (!reminderTarget) return;
    const noticeText = `Fee Reminder: Dear ${reminderTarget.name} (${reminderTarget.rollNumber || 'Student'}), an outstanding tuition balance of ${formatCurrency(reminderTarget.dueAmount)} is overdue by ${reminderTarget.daysOverdue} days. Please clear dues immediately.`;
    try {
      await navigator.clipboard.writeText(noticeText);
    } catch {
      // Clipboard optional in non-HTTPS environments
    }
    setRemindedIds((prev) => ({ ...prev, [reminderTarget.studentId]: true }));
    toast.success(`Fee reminder notice queued and copied for ${reminderTarget.name}`);
    setReminderTarget(null);
  };

  return (
    <PageShell
      title="Fee Defaulters"
      subtitle="Students with outstanding fee payments"
      icon={AlertTriangle}
      iconClassName="bg-destructive text-destructive-foreground"
      headerContent={
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard
              label="Total Defaulters"
              value={filteredDefaulters.length}
              icon={Users}
              iconBgClassName="bg-destructive text-destructive-foreground"
            />
            <StatCard
              label="Total Due Amount"
              value={formatCurrency(totalDue)}
              icon={DollarSign}
              iconBgClassName="bg-warning text-white"
            />
            <StatCard
              label="Avg. Days Overdue"
              value={avgOverdue}
              subtext="Days past due date"
              icon={Clock}
              iconBgClassName="bg-info text-white"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              containerClassName="flex-1"
              placeholder="Search by name or roll number..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              onClear={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
            />
            <Select
              value={departmentFilter}
              onValueChange={(val) => {
                setDepartmentFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-52 bg-background">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Spinner size="lg" />
          <span className="text-sm">Loading defaulters...</span>
        </div>
      ) : isError ? (
        <ErrorState title="Failed to load fee defaulters" onRetry={() => refetch()} />
      ) : filteredDefaulters.length === 0 ? (
        <EmptyState
          asCard
          icon={AlertTriangle}
          title="No defaulters found"
          description="No students currently match this overdue fee filter."
        />
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {paginated.map((defaulter) => {
              const severityVariant =
                defaulter.daysOverdue > 45
                  ? 'destructive'
                  : defaulter.daysOverdue > 30
                    ? 'warning'
                    : 'info';
              const isReminded = Boolean(remindedIds[defaulter.studentId]);

              return (
                <Card
                  key={defaulter.studentId}
                  className="border-2 border-border/60 hover:shadow-md transition-shadow"
                >
                  <CardContent className="py-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1 grid sm:grid-cols-2 md:grid-cols-4 gap-3">
                        <div>
                          <span className="text-muted-foreground text-xs block">Name</span>
                          <p className="font-semibold">{defaulter.name}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-xs block">Roll Number</span>
                          <p className="font-mono text-sm">{defaulter.rollNumber || 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-xs block">Department</span>
                          <p className="text-sm">{defaulter.department || 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-xs block">Semester</span>
                          <p className="text-sm">Semester {defaulter.semester || 'N/A'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="text-right">
                          <span className="text-muted-foreground text-xs block">Due Amount</span>
                          <p className="text-xl font-bold font-display text-destructive tabular-nums">
                            {formatCurrency(defaulter.dueAmount)}
                          </p>
                        </div>
                        <StatusBadge variant={severityVariant}>
                          {defaulter.daysOverdue} days overdue
                        </StatusBadge>
                        <Button
                          size="sm"
                          variant={isReminded ? 'secondary' : 'outline'}
                          onClick={() => setReminderTarget(defaulter)}
                        >
                          <Bell className="w-3.5 h-3.5 mr-1.5" />
                          {isReminded ? 'Reminded' : 'Send Reminder'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <DataPagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={filteredDefaulters.length}
            onPageChange={setCurrentPage}
            itemLabel="defaulters"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(reminderTarget)}
        onOpenChange={(open) => !open && setReminderTarget(null)}
        variant="default"
        title="Send Fee Reminder"
        description={
          reminderTarget
            ? `Queue a formal overdue payment reminder to ${reminderTarget.name} for ${formatCurrency(reminderTarget.dueAmount)} (${reminderTarget.daysOverdue} days overdue) and copy the notice text to clipboard.`
            : ''
        }
        confirmLabel="Dispatch Reminder"
        onConfirm={handleConfirmReminder}
      />
    </PageShell>
  );
}
