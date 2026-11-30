import { apiConfig } from '@/api/apiCall';
import type { Course, Faculty } from '@/api/apiInterface';

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message;
      }
    }
  } catch {
    // Ignore JSON parse errors and fall back to raw message
  }
  return raw;
}

export function resolveCourseFacultyId(
  course: Course | undefined,
  facultyList: Faculty[],
  fallbackFacultyId = '',
): string {
  const courseFacId = course?.facultyId || '';
  if (courseFacId && facultyList.some((f) => f.id === courseFacId)) {
    return courseFacId;
  }
  return fallbackFacultyId;
}

export function countTimetableConflicts(
  entries: Array<{ dayOfWeek?: string; period?: number; facultyId?: string; roomNumber?: string }>,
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
  const token = typeof window !== 'undefined' ? localStorage.getItem('campusone_jwt_token') : null;
  const headers: Record<string, string> = {
    ...(token && !apiConfig.headers.Authorization ? { Authorization: `Bearer ${token}` } : {}),
    ...apiConfig.headers,
  };

  const url = `${apiConfig.baseUrl}/academics/timetable/export?department=${encodeURIComponent(params.department)}&semester=${params.semester}&section=${encodeURIComponent(params.section)}`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Failed to export timetable (${res.status})`);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `timetable_${params.department.replace(/\s+/g, '_')}_S${params.semester}_Sec${params.section}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
