import { downloadAuthenticatedBlob } from '@/api/apiCall';
import type { Course, Faculty } from '@/api/apiInterface';

export const TIMETABLE_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export type TimetableDay = (typeof TIMETABLE_DAYS)[number];

export const TIMETABLE_TIME_SLOTS = [
  { period: 1, time: '09:00 - 09:55' },
  { period: 2, time: '09:55 - 10:50' },
  { period: 3, time: '10:50 - 11:45' },
  { period: 4, time: '11:45 - 12:40' },
  { period: 5, time: '01:30 - 02:25' },
  { period: 6, time: '02:25 - 03:20' },
  { period: 7, time: '03:20 - 04:15' },
] as const;

export const TIMETABLE_TIME_SLOT_LABELS: Record<number, string> = {
  1: '09:00 - 09:55',
  2: '09:55 - 10:50',
  3: '10:50 - 11:45',
  4: '11:45 - 12:40',
  5: '01:30 - 02:25',
  6: '02:25 - 03:20',
  7: '03:20 - 04:15',
  8: '04:15 - 05:10',
  9: '05:10 - 06:05',
  10: '06:05 - 07:00',
};

export function isTimetableDay(value: string): value is TimetableDay {
  return (TIMETABLE_DAYS as readonly string[]).includes(value);
}

export function resolveCourseFacultyId(
  course: Course | undefined,
  facultyList: Faculty[],
  fallbackFacultyId = ''
): string {
  const courseFacId = course?.facultyId || '';
  if (courseFacId && facultyList.some((f) => f.id === courseFacId)) {
    return courseFacId;
  }
  return fallbackFacultyId;
}

export function countTimetableConflicts(
  entries: Array<{ dayOfWeek?: string; period?: number; facultyId?: string; roomNumber?: string }>
): number {
  const slotMap = new Map<string, number>();
  const facultyMap = new Map<string, number>();
  const roomMap = new Map<string, number>();
  let conflicts = 0;

  for (const e of entries) {
    const day = (e.dayOfWeek || '').toLowerCase();
    const period = Number(e.period);
    const slotKey = `${day}_${period}`;
    slotMap.set(slotKey, (slotMap.get(slotKey) || 0) + 1);
    if (slotMap.get(slotKey)! > 1) conflicts++;

    if (e.facultyId) {
      const facKey = `${day}_${period}_${e.facultyId}`;
      facultyMap.set(facKey, (facultyMap.get(facKey) || 0) + 1);
      if (facultyMap.get(facKey)! > 1) conflicts++;
    }

    const room = (e.roomNumber || '').trim().toLowerCase();
    if (room) {
      const roomKey = `${day}_${period}_${room}`;
      roomMap.set(roomKey, (roomMap.get(roomKey) || 0) + 1);
      if (roomMap.get(roomKey)! > 1) conflicts++;
    }
  }

  return conflicts;
}

export async function exportTimetableCsv(params: {
  department: string;
  semester: number;
  section: string;
}): Promise<void> {
  const path = `/academics/timetable/export?department=${encodeURIComponent(params.department)}&semester=${params.semester}&section=${encodeURIComponent(params.section)}`;
  const filename = `timetable_${params.department.replace(/\s+/g, '_')}_S${params.semester}_Sec${params.section}.csv`;
  await downloadAuthenticatedBlob(path, filename);
}

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
