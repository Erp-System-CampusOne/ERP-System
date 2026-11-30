import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Bell,
  Plus,
  Calendar,
  AlertTriangle,
  Pin,
  Edit,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchInput } from '@/components/ui/search-input';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useNotices, useNoticeMutations } from '@/features/admin/hooks';
import { cn, extractApiErrorMessage, safeFormatDate } from '@/lib/utils';
import type { Notice as ApiNotice } from '@/api/apiInterface';

type NoticeCategory = 'general' | 'academic' | 'examination' | 'events' | 'fee';
type NoticeAudience = 'all' | 'student' | 'faculty' | 'hod';

const VALID_CATEGORIES: NoticeCategory[] = [
  'general',
  'academic',
  'examination',
  'events',
  'fee',
];
const VALID_AUDIENCES: NoticeAudience[] = ['all', 'student', 'faculty', 'hod'];

export default function AdminNotices() {
  const { data: noticesData, isLoading, isError, refetch } = useNotices();
  const noticeMutations = useNoticeMutations();

  const allNotices = useMemo(
    () => (Array.isArray(noticesData) ? noticesData : []) as ApiNotice[],
    [noticesData]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<ApiNotice | null>(null);
  const [deletingNotice, setDeletingNotice] = useState<ApiNotice | null>(null);
  const [formState, setFormState] = useState({
    title: '',
    content: '',
    category: 'general' as NoticeCategory,
    targetRole: 'all' as NoticeAudience,
    isUrgent: false,
  });

  const filteredNotices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allNotices.filter((notice) => {
      const matchesSearch =
        !q ||
        notice.title?.toLowerCase().includes(q) ||
        notice.content?.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === 'all' || notice.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [allNotices, searchQuery, categoryFilter]);

  const urgentNotices = useMemo(
    () => allNotices.filter((n) => n.isUrgent),
    [allNotices]
  );

  const openCreateModal = () => {
    setEditingNotice(null);
    setFormState({
      title: '',
      content: '',
      category: 'general',
      targetRole: 'all',
      isUrgent: false,
    });
    setDialogOpen(true);
  };

  const openEditModal = (notice: ApiNotice) => {
    const cat = VALID_CATEGORIES.includes(notice.category as NoticeCategory)
      ? (notice.category as NoticeCategory)
      : 'general';
    const aud = VALID_AUDIENCES.includes(notice.targetRole as NoticeAudience)
      ? (notice.targetRole as NoticeAudience)
      : 'all';
    setEditingNotice(notice);
    setFormState({
      title: notice.title || '',
      content: notice.content || '',
      category: cat,
      targetRole: aud,
      isUrgent: Boolean(notice.isUrgent),
    });
    setDialogOpen(true);
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim() || !formState.content.trim()) {
      toast.error('Please enter both a notice title and content.');
      return;
    }

    try {
      if (editingNotice) {
        await noticeMutations.update.mutateAsync({
          id: editingNotice.id,
          ...formState,
          title: formState.title.trim(),
          content: formState.content.trim(),
        });
        toast.success('Notice updated.');
      } else {
        await noticeMutations.create.mutateAsync({
          ...formState,
          title: formState.title.trim(),
          content: formState.content.trim(),
        });
        toast.success('Notice published.');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save notice.'));
    }
  };

  const handleDeleteNotice = async () => {
    if (!deletingNotice) return;
    try {
      await noticeMutations.remove.mutateAsync(deletingNotice.id);
      toast.success(`Deleted notice "${deletingNotice.title}".`);
      setDeletingNotice(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to delete notice.'));
    }
  };

  const isSaving = noticeMutations.create.isPending || noticeMutations.update.isPending;

  return (
    <PageShell
      title="Notice Board"
      subtitle="Publish announcements, circulars, and urgent campus notifications"
      icon={Bell}
      actions={
        <Button size="sm" onClick={openCreateModal} className="gap-1.5">
          <Plus className="w-4 h-4" /> Create Notice
        </Button>
      }
      headerContent={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Notices"
            value={isLoading ? '—' : allNotices.length}
            icon={Bell}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Urgent Alerts"
            value={isLoading ? '—' : urgentNotices.length}
            icon={AlertTriangle}
            iconBgClassName="bg-destructive text-destructive-foreground"
          />
          <StatCard
            label="Pinned"
            value={isLoading ? '—' : allNotices.filter((n) => n.isPinned).length}
            icon={Pin}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Published Today"
            value={
              isLoading
                ? '—'
                : allNotices.filter(
                    (n) => new Date(n.publishedAt).toDateString() === new Date().toDateString()
                  ).length
            }
            icon={Calendar}
            iconBgClassName="bg-success text-white"
          />
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-4">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-display">All Notices</CardTitle>
                  <CardDescription>{filteredNotices.length} announcements</CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <SearchInput
                    containerClassName="sm:w-52"
                    placeholder="Search notices..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onClear={() => setSearchQuery('')}
                  />
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-full sm:w-44">
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="examination">Examination</SelectItem>
                      <SelectItem value="events">Events</SelectItem>
                      <SelectItem value="fee">Fee</SelectItem>
                      <SelectItem value="general">General</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isError ? (
                <ErrorState
                  asCard={false}
                  title="Failed to load notice board"
                  onRetry={() => refetch()}
                />
              ) : isLoading ? (
                <CardListSkeleton count={3} />
              ) : filteredNotices.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No Notices Found"
                  description="No circulars match your search or category filter."
                />
              ) : (
                <div className="space-y-3">
                  {filteredNotices.map((notice) => (
                    <div
                      key={notice.id}
                      className={cn(
                        'p-4 rounded-xl border-2 bg-card transition-colors',
                        notice.isUrgent ? 'border-destructive/40' : 'border-border/60'
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {notice.isUrgent && (
                              <StatusBadge variant="destructive" label="Urgent" />
                            )}
                            <StatusBadge
                              variant={
                                notice.category === 'examination'
                                  ? 'warning'
                                  : notice.category === 'academic'
                                    ? 'info'
                                    : notice.category === 'fee'
                                      ? 'success'
                                      : 'secondary'
                              }
                              label={(notice.category || 'general').toUpperCase()}
                            />
                            {notice.isPinned && (
                              <Badge variant="primarySubtle" className="text-[10px]">
                                Pinned
                              </Badge>
                            )}
                          </div>
                          <h3 className="font-display font-semibold mt-2 text-foreground">
                            {notice.title}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {notice.content}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {safeFormatDate(notice.publishedAt, 'MMM d, yyyy')}
                            </span>
                            {notice.publishedBy && <span>By {notice.publishedBy}</span>}
                            <Badge variant="secondary" className="text-[10px] capitalize">
                              {notice.targetRole || 'all'}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className={cn('h-8 w-8', notice.isPinned && 'text-primary')}
                            onClick={() => noticeMutations.pin.mutate(notice.id)}
                            aria-label="Pin notice"
                          >
                            <Pin className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-primary"
                            onClick={() => openEditModal(notice)}
                            aria-label="Edit notice"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-destructive"
                            onClick={() => setDeletingNotice(notice)}
                            aria-label="Delete notice"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                <CardTitle className="text-base font-display">Urgent Notices</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {urgentNotices.length === 0 ? (
                <p className="text-center text-muted-foreground py-4 text-sm">
                  No urgent notices active.
                </p>
              ) : (
                <div className="space-y-3">
                  {urgentNotices.slice(0, 3).map((notice) => (
                    <div
                      key={notice.id}
                      className="p-3 rounded-xl bg-destructive/5 border-l-4 border-destructive"
                    >
                      <p className="font-medium text-sm line-clamp-2">{notice.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {safeFormatDate(notice.publishedAt, 'MMM d, yyyy')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-2 border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-display">Category Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {VALID_CATEGORIES.map((cat) => (
                <div key={cat} className="flex items-center justify-between">
                  <span className="text-muted-foreground capitalize">{cat}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {allNotices.filter((n) => n.category === cat).length}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editingNotice ? 'Edit Notice' : 'Create New Notice'}
            </DialogTitle>
            <DialogDescription>
              Broadcast an institutional circular to selected campus audiences.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNotice} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="notice-title">Title *</Label>
              <Input
                id="notice-title"
                required
                placeholder="End-Semester Examination Schedule..."
                value={formState.title}
                onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notice-content">Content *</Label>
              <textarea
                id="notice-content"
                required
                rows={4}
                className="flex w-full rounded-lg border-2 border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Write complete announcement details..."
                value={formState.content}
                onChange={(e) => setFormState({ ...formState, content: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={formState.category}
                  onValueChange={(val) =>
                    setFormState({ ...formState, category: val as NoticeCategory })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="academic">Academic</SelectItem>
                    <SelectItem value="examination">Examination</SelectItem>
                    <SelectItem value="events">Events</SelectItem>
                    <SelectItem value="fee">Fee &amp; Dues</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Target Audience</Label>
                <Select
                  value={formState.targetRole}
                  onValueChange={(val) =>
                    setFormState({ ...formState, targetRole: val as NoticeAudience })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="student">Students</SelectItem>
                    <SelectItem value="faculty">Faculty</SelectItem>
                    <SelectItem value="hod">HODs</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={formState.isUrgent}
                onChange={(e) => setFormState({ ...formState, isUrgent: e.target.checked })}
                className="w-4 h-4 rounded border-input accent-primary"
              />
              <span>Mark as urgent announcement</span>
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Spinner size="sm" className="text-current" />
                ) : editingNotice ? (
                  'Save Changes'
                ) : (
                  'Publish Notice'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingNotice)}
        onOpenChange={(open) => {
          if (!open) setDeletingNotice(null);
        }}
        title="Delete Notice"
        description={
          <>
            Remove announcement <strong>{deletingNotice?.title}</strong> from the campus notice
            board?
          </>
        }
        confirmLabel="Delete Notice"
        isLoading={noticeMutations.remove.isPending}
        onConfirm={handleDeleteNotice}
      />
    </PageShell>
  );
}
