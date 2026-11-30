import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Calendar,
  MapPin,
  Clock,
  User,
  Info,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PageShell } from '@/components/shared/PageShell';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useStudentTimetable, useCourseDetails } from '@/features/student/hooks';
import {
  TIMETABLE_DAYS,
  TIMETABLE_TIME_SLOT_LABELS,
  isTimetableDay,
  type TimetableDay,
} from '@/lib/timetableUtils';
import type { TimetableEntry } from '@/api/apiInterface';
import { cn } from '@/lib/utils';

const BASE_PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

function ClassDetailsModal({
  entry,
  onClose,
}: {
  entry: TimetableEntry | null;
  onClose: () => void;
}) {
  const { data: courseDetails, isLoading: isLoadingCourse } = useCourseDetails(
    entry?.courseId ?? null
  );

  return (
    <Dialog open={!!entry} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] sm:w-full max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        {entry && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-primary/15 text-primary">
                  {entry.subjectCode}
                </span>
                {courseDetails?.type && (
                  <Badge variant="secondary" className="capitalize">
                    {courseDetails.type}
                  </Badge>
                )}
                {courseDetails?.credits !== undefined && (
                  <span className="text-xs text-muted-foreground font-medium">
                    {courseDetails.credits} Credits
                  </span>
                )}
              </div>
              <DialogTitle className="font-display text-xl leading-snug">
                {entry.subjectName || entry.subjectCode}
              </DialogTitle>
              <DialogDescription>Schedule &amp; Room Assignment Details</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    <span>Day &amp; Period</span>
                  </div>
                  <p className="text-sm font-semibold">
                    {entry.dayOfWeek}, Period {entry.period}
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    <span>Time Slot</span>
                  </div>
                  <p className="text-xs font-semibold font-mono mt-0.5">
                    {entry.timeSlot || TIMETABLE_TIME_SLOT_LABELS[entry.period] || 'Not specified'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    <span>Room</span>
                  </div>
                  <p className="text-sm font-semibold">{entry.roomNumber || 'Not assigned'}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="w-3.5 h-3.5 text-primary" />
                    <span>Instructor</span>
                  </div>
                  <p className="text-sm font-semibold truncate">
                    {entry.facultyName || 'Instructor not assigned'}
                  </p>
                </div>
              </div>

              {entry.courseId && isLoadingCourse ? (
                <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ) : courseDetails?.description ? (
                <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <Info className="w-3.5 h-3.5 text-primary" />
                    <span>Course Overview</span>
                  </div>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {courseDetails.description}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TimetableCell({
  entry,
  day,
  period,
  isToday,
  onSelect,
}: {
  entry: TimetableEntry | null;
  day: string;
  period: number;
  isToday: boolean;
  onSelect: (entry: TimetableEntry) => void;
}) {
  if (!entry) {
    return (
      <div
        className={cn(
          'min-h-[58px] p-2 rounded-lg border border-dashed flex items-center justify-center transition-colors',
          isToday ? 'bg-primary/[0.04] border-primary/25' : 'bg-muted/15 border-border/40'
        )}
        aria-hidden="true"
      >
        <span className="text-[10px] text-muted-foreground/30 font-mono">—</span>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Class ${entry.subjectCode}: ${entry.subjectName || ''}, ${day} Period ${period}, Room ${entry.roomNumber || 'TBA'}`}
      onClick={() => onSelect(entry)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(entry);
        }
      }}
      className={cn(
        'min-h-[58px] p-2 rounded-lg border-2 transition-all cursor-pointer group flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none text-left',
        isToday
          ? 'bg-primary/15 border-primary/50 hover:border-primary hover:bg-primary/20'
          : 'bg-primary/10 border-primary/30 hover:border-primary/60 hover:bg-primary/15'
      )}
    >
      <div>
        <p className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors leading-tight">
          {entry.subjectCode}
        </p>
        <p className="text-xs text-muted-foreground line-clamp-2 leading-tight mt-0.5">
          {entry.subjectName || entry.subjectCode}
        </p>
      </div>
      <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-1 pt-1 border-t border-primary/10">
        <span className="flex items-center gap-1 font-medium">
          <MapPin className="w-2.5 h-2.5 shrink-0 text-primary" />
          {entry.roomNumber || 'TBA'}
        </span>
        {entry.facultyName && (
          <span
            className="truncate max-w-[65px] text-[10px] text-muted-foreground/80 hidden xl:inline"
            title={entry.facultyName}
          >
            {entry.facultyName}
          </span>
        )}
      </div>
    </div>
  );
}

function TimetableSkeleton() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-2">
        <Skeleton className="h-10" />
        {TIMETABLE_DAYS.map((day) => (
          <Skeleton key={day} className="h-10" />
        ))}
      </div>
      {BASE_PERIODS.map((p) => (
        <div key={p} className="grid grid-cols-7 gap-2">
          <Skeleton className="h-[58px]" />
          {TIMETABLE_DAYS.map((d) => (
            <Skeleton key={`${d}-${p}`} className="h-[58px]" />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function StudentTimetable() {
  const { data: timetable, isLoading, isError, refetch } = useStudentTimetable();

  const todayName = format(new Date(), 'EEEE');
  const currentDay: TimetableDay | null = isTimetableDay(todayName) ? todayName : null;

  const [selectedEntry, setSelectedEntry] = useState<TimetableEntry | null>(null);
  const [mobileDay, setMobileDay] = useState<TimetableDay>(() => currentDay ?? 'Monday');

  const periods = useMemo(() => {
    const maxEntryPeriod = (timetable?.entries || []).reduce(
      (max, e) => Math.max(max, Number(e.period) || 0),
      0
    );
    const maxPeriod = Math.max(8, Math.min(10, maxEntryPeriod));
    return Array.from({ length: maxPeriod }, (_, idx) => idx + 1);
  }, [timetable]);

  const timetableMap = useMemo(() => {
    if (!timetable?.entries) return {};
    const map: Record<string, TimetableEntry> = {};
    timetable.entries.forEach((entry: TimetableEntry) => {
      map[`${entry.dayOfWeek}-${entry.period}`] = entry;
    });
    return map;
  }, [timetable]);

  const mobileEntries = useMemo(() => {
    if (!timetable?.entries) return [];
    return timetable.entries
      .filter((e) => e.dayOfWeek === mobileDay)
      .sort((a, b) => a.period - b.period);
  }, [timetable, mobileDay]);

  const totalClasses = timetable?.entries?.length ?? 0;

  return (
    <PageShell
      title="Timetable"
      subtitle="Weekly class schedule and room assignments"
      icon={Calendar}
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-medium">
            <Calendar className="w-4 h-4" />
            <span>
              Semester {timetable?.semester ?? '—'} · Section {timetable?.section ?? '—'}
            </span>
          </div>
          <Badge variant="secondary" className="font-mono text-xs">
            {totalClasses} {totalClasses === 1 ? 'class' : 'classes'} scheduled
          </Badge>
        </div>
      }
    >
      {isError ? (
        <ErrorState
          title="Failed to load timetable"
          message="Unable to fetch your class schedule. Please check your connection and retry."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card className="border-2 border-border/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display">Weekly Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            <TimetableSkeleton />
          </CardContent>
        </Card>
      ) : totalClasses === 0 ? (
        <EmptyState
          asCard
          icon={Calendar}
          title="No Classes Scheduled"
          description={`There are no scheduled timetable entries for Semester ${timetable?.semester ?? 1} · Section ${timetable?.section ?? 'A'} at this time.`}
        />
      ) : (
        <Card className="border-2 border-border/60 shadow-sm">
          <CardHeader className="pb-4">
            <div>
              <CardTitle className="text-lg font-display">Weekly Schedule</CardTitle>
              <CardDescription>
                Click any scheduled class to view details and instructor information
              </CardDescription>
            </div>

            <div className="flex sm:hidden overflow-x-auto gap-1.5 pt-3 pb-1 border-t mt-3">
              {TIMETABLE_DAYS.map((day) => {
                const dayHasClasses = timetable?.entries?.some((e) => e.dayOfWeek === day);
                const isSelected = mobileDay === day;
                const isToday = currentDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setMobileDay(day)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5',
                      isSelected
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : isToday
                          ? 'bg-primary/10 text-primary border border-primary/30'
                          : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                    )}
                  >
                    <span>{day.slice(0, 3)}</span>
                    {isToday && (
                      <span
                        className={cn(
                          'text-[9px] uppercase font-bold',
                          isSelected ? 'text-primary-foreground/90' : 'text-primary'
                        )}
                      >
                        Today
                      </span>
                    )}
                    {dayHasClasses && (
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full',
                          isSelected ? 'bg-primary-foreground' : 'bg-primary'
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </CardHeader>

          <CardContent>
            <div className="sm:hidden space-y-3">
              <div className="flex items-center justify-between pb-1 border-b">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm">{mobileDay}</h3>
                  {currentDay === mobileDay && (
                    <Badge variant="primarySubtle" className="text-[10px]">
                      Today
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {mobileEntries.length} {mobileEntries.length === 1 ? 'class' : 'classes'}
                </span>
              </div>
              {mobileEntries.length === 0 ? (
                <div className="p-8 text-center rounded-lg border border-dashed border-border/60 bg-muted/10">
                  <p className="text-sm text-muted-foreground">
                    No classes scheduled for {mobileDay}.
                  </p>
                </div>
              ) : (
                mobileEntries.map((entry) => (
                  <div
                    key={entry.id || `${entry.dayOfWeek}-${entry.period}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedEntry(entry)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedEntry(entry);
                      }
                    }}
                    className="p-3.5 rounded-xl border-2 border-primary/20 bg-primary/5 hover:border-primary/50 transition-all cursor-pointer space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-primary/15 text-primary">
                            {entry.subjectCode}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            Period {entry.period}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm mt-1 leading-snug">
                          {entry.subjectName || entry.subjectCode}
                        </h4>
                      </div>
                      <span className="px-2 py-1 rounded-md bg-background border text-[11px] font-mono shrink-0">
                        {entry.timeSlot || TIMETABLE_TIME_SLOT_LABELS[entry.period]}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-primary/10">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-primary shrink-0" />
                        {entry.roomNumber || 'TBA'}
                      </span>
                      {entry.facultyName && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 shrink-0" />
                          {entry.facultyName}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <div className="min-w-[720px]">
                <div className="grid grid-cols-7 gap-2 pb-2">
                  <div className="p-2 text-center rounded-lg bg-muted/40 flex items-center justify-center">
                    <span className="text-xs font-semibold text-muted-foreground">Period</span>
                  </div>
                  {TIMETABLE_DAYS.map((day) => {
                    const isToday = currentDay === day;
                    return (
                      <div
                        key={day}
                        className={cn(
                          'text-center p-2 rounded-lg border flex items-center justify-center gap-1.5',
                          isToday
                            ? 'bg-primary/10 border-primary text-primary font-bold'
                            : 'bg-muted/30 border-border/40 text-foreground font-semibold'
                        )}
                      >
                        <span className="text-xs">{day}</span>
                        {isToday && (
                          <Badge className="text-[9px] px-1.5 py-0">Today</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {periods.map((period) => (
                    <div key={period} className="grid grid-cols-7 gap-2 items-stretch">
                      <div className="flex flex-col items-center justify-center p-1.5 bg-muted/20 rounded-lg border border-border/30 min-h-[58px]">
                        <span className="text-xs font-bold font-mono text-foreground">
                          P{period}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono text-center leading-tight mt-0.5">
                          {TIMETABLE_TIME_SLOT_LABELS[period]?.split(' - ')[0]}
                        </span>
                      </div>

                      {TIMETABLE_DAYS.map((day) => (
                        <TimetableCell
                          key={`${day}-${period}`}
                          entry={timetableMap[`${day}-${period}`] || null}
                          day={day}
                          period={period}
                          isToday={currentDay === day}
                          onSelect={setSelectedEntry}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <ClassDetailsModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </PageShell>
  );
}
