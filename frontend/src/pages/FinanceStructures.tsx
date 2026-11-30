import React, { useState } from 'react';
import { toast } from 'sonner';
import { DollarSign, Plus } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/search-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useCreateFeeStructure, useFeeStructures } from '@/features/finance/hooks';
import { extractApiErrorMessage, formatCurrency, safeFormatDate } from '@/lib/utils';
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';

export default function FinanceStructures() {
  const { data: structures, isLoading, isError, refetch } = useFeeStructures();
  const createStructure = useCreateFeeStructure();

  const [searchTerm, setSearchTerm] = useState('');
  const [programFilter, setProgramFilter] = useState('all');
  const [showDialog, setShowDialog] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    program: 'B.Tech',
    quota: 'general' as 'general' | 'merit' | 'management' | 'nri',
    tuitionFee: '0',
    hostelFee: '0',
    examFee: '0',
    libraryDeposit: '0',
    dueDate: '',
  });

  const filteredStructures =
    structures?.filter((s) => {
      const matchesSearch =
        s.program.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.quota || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesProgram = programFilter === 'all' || s.program === programFilter;
      return matchesSearch && matchesProgram;
    }) || [];

  const programs = [...new Set(structures?.map((s) => s.program) || [])];

  const submitStructure = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    try {
      await createStructure.mutateAsync({
        program: form.program,
        quota: form.quota,
        tuitionFee: Number(form.tuitionFee),
        hostelFee: Number(form.hostelFee),
        examFee: Number(form.examFee),
        libraryDeposit: Number(form.libraryDeposit),
        dueDate: form.dueDate || undefined,
      });
      toast.success('Fee structure saved');
      setShowDialog(false);
    } catch (error: unknown) {
      const msg = extractApiErrorMessage(error, 'Unable to save the fee structure.');
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <PageShell
      title="Fee Structure Master"
      subtitle="Manage program-wise tuition, hostel, and exam fees"
      icon={DollarSign}
      actions={
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Add / Update Structure
        </Button>
      }
      headerContent={
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            containerClassName="flex-1"
            placeholder="Search by program or quota..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onClear={() => setSearchTerm('')}
          />
          <Select value={programFilter} onValueChange={setProgramFilter}>
            <SelectTrigger className="w-full sm:w-52 bg-background">
              <SelectValue placeholder="All Programs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Programs</SelectItem>
              {programs.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Spinner size="lg" />
          <span className="text-sm">Loading fee structures...</span>
        </div>
      ) : isError ? (
        <ErrorState title="Failed to load fee structures" onRetry={() => refetch()} />
      ) : filteredStructures.length === 0 ? (
        <EmptyState
          asCard
          icon={DollarSign}
          title="No fee structures found"
          description="Create a program & quota fee schedule or adjust your search filter."
          action={{
            label: 'Create Fee Structure',
            icon: Plus,
            onClick: () => setShowDialog(true),
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredStructures.map((structure) => (
            <Card key={structure.id} className="border-2 border-border/60 hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-2">
                  <CardTitle className="text-lg font-display">{structure.program}</CardTitle>
                  <StatusBadge status={structure.quota || 'general'} variant="primarySubtle" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground block">Tuition Fee</span>
                    <p className="font-semibold tabular-nums">
                      {formatCurrency(structure.tuitionFee || 0)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Hostel Fee</span>
                    <p className="font-semibold tabular-nums">
                      {formatCurrency(structure.hostelFee || 0)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Exam Fee</span>
                    <p className="font-semibold tabular-nums">
                      {formatCurrency(structure.examFee || 0)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Library Deposit</span>
                    <p className="font-semibold tabular-nums">
                      {formatCurrency(structure.libraryDeposit || 0)}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-border">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Amount</span>
                    <p className="text-xl font-bold font-display text-primary tabular-nums">
                      {formatCurrency(structure.totalAmount)}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Due: {safeFormatDate(structure.dueDate, 'dd MMM yyyy')}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Create or Update Fee Structure</DialogTitle>
            <DialogDescription>
              Updating an existing program &amp; quota combination recalculates student fee status automatically.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={submitStructure}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fee-program">Program</Label>
                <Input
                  id="fee-program"
                  required
                  value={form.program}
                  onChange={(e) => setForm({ ...form, program: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fee-quota">Quota</Label>
                <Select
                  value={form.quota}
                  onValueChange={(val) =>
                    setForm({ ...form, quota: val as typeof form.quota })
                  }
                >
                  <SelectTrigger id="fee-quota">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="merit">Merit</SelectItem>
                    <SelectItem value="management">Management</SelectItem>
                    <SelectItem value="nri">NRI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fee-due-date">Due Date</Label>
                <Input
                  id="fee-due-date"
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
              {(
                [
                  { id: 'tuitionFee', label: 'Tuition Fee (INR)' },
                  { id: 'hostelFee', label: 'Hostel Fee (INR)' },
                  { id: 'examFee', label: 'Exam Fee (INR)' },
                  { id: 'libraryDeposit', label: 'Library Deposit (INR)' },
                ] as const
              ).map((field) => (
                <div key={field.id} className="space-y-1.5">
                  <Label htmlFor={field.id}>{field.label}</Label>
                  <Input
                    id={field.id}
                    min="0"
                    step="0.01"
                    required
                    type="number"
                    value={form[field.id]}
                    onChange={(e) => setForm({ ...form, [field.id]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            {formError && (
              <p className="text-sm text-destructive bg-destructive/10 p-2.5 rounded-lg">
                {formError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createStructure.isPending}>
                {createStructure.isPending && <Spinner size="sm" className="text-current" />}
                Save Structure
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
