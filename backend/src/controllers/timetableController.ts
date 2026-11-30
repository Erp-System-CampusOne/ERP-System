import { Request, Response } from 'express';
import { DayOfWeek } from '@prisma/client';
import prisma from '../config/db';
import { AuthRequest } from '../middlewares/authMiddleware';
import { getUserActiveRoles } from '../services/roleService';

const VALID_DAYS: readonly DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DEFAULT_TIME_SLOTS: Record<number, string> = {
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

function normalizeDayOfWeek(rawDay: unknown): DayOfWeek | null {
  if (typeof rawDay !== 'string') return null;
  const trimmed = rawDay.trim().toLowerCase();
  return VALID_DAYS.find((d) => d.toLowerCase() === trimmed) ?? null;
}

function parsePositiveInt(val: unknown, min: number, max: number): number | null {
  if (val === undefined || val === null || val === '') return null;
  const parsed = Number(val);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

async function resolveDepartment(identifier: unknown) {
  if (typeof identifier !== 'string' || !identifier.trim()) return null;
  const trimmed = identifier.trim();
  return prisma.department.findFirst({
    where: {
      OR: [
        { id: trimmed },
        { name: { equals: trimmed, mode: 'insensitive' } },
        { code: { equals: trimmed, mode: 'insensitive' } },
      ],
    },
    include: {
      headOfDepartment: { select: { userId: true } },
    },
  });
}

function formatTimetableEntry(e: {
  id: string;
  dayOfWeek: DayOfWeek;
  period: number;
  timeSlot: string;
  courseId: string;
  facultyId: string;
  departmentId: string;
  roomNumber: string;
  section: string;
  semester: number;
  course: { code: string; name: string };
  faculty: { user: { name: string } | null };
}) {
  return {
    id: e.id,
    dayOfWeek: e.dayOfWeek,
    period: e.period,
    timeSlot: e.timeSlot,
    courseId: e.courseId,
    subjectCode: e.course.code,
    subjectName: e.course.name,
    facultyId: e.facultyId,
    facultyName: e.faculty.user?.name || 'Unassigned',
    departmentId: e.departmentId,
    roomNumber: e.roomNumber,
    section: e.section,
    semester: e.semester,
  };
}

/**
 * Verifies whether the authenticated caller may mutate timetables for targetDepartmentId.
 * Supports Admin, active Institution-Wide HOD (all divisions), and legacy department-scoped HODs.
 */
async function isCallerAuthorizedForDepartment(
  req: AuthRequest,
  targetDepartmentId: string,
  targetDeptHeadUserId: string | null | undefined,
): Promise<boolean> {
  const callerId = req.user?.id;
  if (!callerId) return false;

  const activeRoles = await getUserActiveRoles(callerId);
  if (activeRoles.includes('admin')) {
    return true;
  }

  if (!activeRoles.includes('hod')) {
    return false;
  }

  // Single Institution-Wide HOD: active institution assignment grants authority across all divisions.
  const activeInstitutionHod = await prisma.institutionHodAssignment.findFirst({
    where: { isActive: true },
    select: { userId: true },
  });

  if (activeInstitutionHod) {
    return activeInstitutionHod.userId === callerId;
  }

  // Legacy per-department HOD mode (only if department explicitly designates a head):
  if (targetDeptHeadUserId) {
    return targetDeptHeadUserId === callerId;
  }

  const assignedHodDept = await prisma.department.findFirst({
    where: { headOfDepartment: { userId: callerId } },
    select: { id: true },
  });

  if (assignedHodDept) {
    return assignedHodDept.id === targetDepartmentId;
  }

  // Un-migrated/seeded single-HOD state without InstitutionHodAssignment row: allow active HOD.
  return true;
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const getTimetables = async (req: Request, res: Response) => {
  try {
    const { section, semester, department, facultyId } = req.query;

    const whereClause: Record<string, unknown> = {};
    if (section && typeof section === 'string' && section.trim()) {
      whereClause.section = section.trim();
    }

    let parsedSemester: number | undefined;
    if (semester !== undefined && semester !== '') {
      const validSem = parsePositiveInt(semester, 1, 12);
      if (validSem === null) {
        return res.status(400).json({ success: false, message: 'Invalid semester filter' });
      }
      parsedSemester = validSem;
      whereClause.semester = parsedSemester;
    }

    if (facultyId && typeof facultyId === 'string' && facultyId.trim()) {
      whereClause.facultyId = facultyId.trim();
    }

    if (department) {
      const dept = await resolveDepartment(department);
      if (!dept) {
        return res.json({
          section: (typeof section === 'string' && section.trim()) || 'A',
          semester: parsedSemester ?? 1,
          entries: [],
        });
      }
      whereClause.departmentId = dept.id;
    }

    const entries = await prisma.timetableEntry.findMany({
      where: whereClause,
      include: {
        course: true,
        faculty: { include: { user: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
    });

    res.json({
      section: (typeof section === 'string' && section.trim()) || (entries[0]?.section ?? 'A'),
      semester: parsedSemester ?? (entries[0]?.semester ?? 1),
      entries: entries.map(formatTimetableEntry),
    });
  } catch (error) {
    console.error('Failed to get timetables:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const generateTimetable = async (req: Request, res: Response) => {
  try {
    const { department, semester, sections } = req.body;

    let departmentId: string | undefined;
    if (department) {
      const dept = await resolveDepartment(department);
      if (!dept) {
        return res.status(400).json({ success: false, message: 'Department not found' });
      }
      departmentId = dept.id;
    }

    const whereClause: Record<string, unknown> = {};
    let parsedSemester: number | undefined;
    if (semester !== undefined && semester !== '') {
      const validSem = parsePositiveInt(semester, 1, 12);
      if (validSem === null) {
        return res.status(400).json({ success: false, message: 'Invalid semester value' });
      }
      parsedSemester = validSem;
      whereClause.semester = parsedSemester;
    }

    if (Array.isArray(sections) && sections.length > 0) {
      whereClause.section = { in: sections.map((s) => String(s).trim()).filter(Boolean) };
    }
    if (departmentId) whereClause.departmentId = departmentId;

    const entries = await prisma.timetableEntry.findMany({
      where: whereClause,
      include: {
        course: true,
        faculty: { include: { user: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
    });

    res.json({
      section: Array.isArray(sections) && sections[0] ? String(sections[0]) : 'A',
      semester: parsedSemester ?? 1,
      entries: entries.map(formatTimetableEntry),
    });
  } catch (error) {
    console.error('Failed to generate timetable:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const saveTimetable = async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const { department, semester, section, entries } = req.body;

    if (!department) {
      return res.status(400).json({ success: false, message: 'Department is required' });
    }

    const dept = await resolveDepartment(department);
    if (!dept) {
      return res.status(400).json({ success: false, message: 'Department not found' });
    }

    const authorized = await isCallerAuthorizedForDepartment(
      authReq,
      dept.id,
      dept.headOfDepartment?.userId,
    );
    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to modify timetables for this department',
      });
    }

    if (!Array.isArray(entries)) {
      return res.status(400).json({ success: false, message: 'Entries must be an array' });
    }

    const parsedSemester = semester === undefined || semester === null || semester === ''
      ? 1
      : parsePositiveInt(semester, 1, 12);
    if (parsedSemester === null) {
      return res.status(400).json({
        success: false,
        message: 'Invalid semester. Must be an integer between 1 and 12.',
      });
    }

    const targetSection = typeof section === 'string' && section.trim() ? section.trim() : 'A';

    // Load department courses/faculty for fallback resolution, plus validate all referenced IDs
    const [deptCourses, deptFaculties] = await Promise.all([
      prisma.course.findMany({
        where: { departmentId: dept.id },
        select: { id: true, code: true, name: true, facultyId: true, departmentId: true },
      }),
      prisma.faculty.findMany({
        where: { departmentId: dept.id },
        include: { user: true },
      }),
    ]);

    const deptCourseMap = new Map(deptCourses.map((c) => [c.id, c]));
    const deptFacultyMap = new Map(deptFaculties.map((f) => [f.id, f]));

    const candidateCourseIds = Array.from(
      new Set(
        entries
          .map((e: any) => (typeof e?.courseId === 'string' ? e.courseId.trim() : ''))
          .filter(Boolean),
      ),
    );
    const allCourses = candidateCourseIds.length > 0
      ? await prisma.course.findMany({
          where: { id: { in: candidateCourseIds } },
          select: { id: true, code: true, name: true, facultyId: true, departmentId: true },
        })
      : [];
    const courseMap = new Map(allCourses.map((c) => [c.id, c]));

    const dataToInsert: Array<{
      courseId: string;
      facultyId: string;
      departmentId: string;
      semester: number;
      section: string;
      dayOfWeek: DayOfWeek;
      period: number;
      timeSlot: string;
      roomNumber: string;
    }> = [];

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i] ?? {};

      const normalizedDay = normalizeDayOfWeek(e.dayOfWeek);
      if (!normalizedDay) {
        return res.status(400).json({
          success: false,
          message: `Invalid day of week "${e.dayOfWeek}" at entry ${i + 1}. Must be Monday through Saturday.`,
        });
      }

      const period = parsePositiveInt(e.period, 1, 10);
      if (period === null) {
        return res.status(400).json({
          success: false,
          message: `Invalid period "${e.period}" at entry ${i + 1}. Must be an integer between 1 and 10.`,
        });
      }

      const courseId = typeof e.courseId === 'string' ? e.courseId.trim() : '';
      if (!courseId) {
        return res.status(400).json({
          success: false,
          message: `Missing course assignment for entry on ${normalizedDay}, Period ${period}.`,
        });
      }

      const courseRecord = courseMap.get(courseId) || deptCourseMap.get(courseId);
      if (!courseRecord) {
        return res.status(400).json({
          success: false,
          message: `Unknown course "${courseId}" on ${normalizedDay}, Period ${period}.`,
        });
      }

      let resolvedFacultyId = typeof e.facultyId === 'string' ? e.facultyId.trim() : '';
      if (!resolvedFacultyId && typeof e.faculty === 'string' && deptFacultyMap.has(e.faculty.trim())) {
        resolvedFacultyId = e.faculty.trim();
      } else if (!resolvedFacultyId && typeof e.faculty?.id === 'string') {
        resolvedFacultyId = e.faculty.id.trim();
      }
      if (!resolvedFacultyId && courseRecord.facultyId) {
        resolvedFacultyId = courseRecord.facultyId;
      }
      if (!resolvedFacultyId && typeof e.facultyName === 'string' && e.facultyName.trim()) {
        const nameTarget = e.facultyName.trim().toLowerCase();
        const matched = deptFaculties.find((f) => f.user?.name?.toLowerCase() === nameTarget);
        if (matched) {
          resolvedFacultyId = matched.id;
        }
      }

      if (!resolvedFacultyId) {
        return res.status(400).json({
          success: false,
          message: `Missing faculty assignment for ${courseRecord.code} - ${courseRecord.name} on ${normalizedDay}, Period ${period}. Please assign a faculty instructor.`,
        });
      }

      const resolvedRoom = typeof e.roomNumber === 'string' ? e.roomNumber.trim() : '';
      if (!resolvedRoom) {
        return res.status(400).json({
          success: false,
          message: `Missing room number for ${courseRecord.code} on ${normalizedDay}, Period ${period}.`,
        });
      }

      const timeSlot = typeof e.timeSlot === 'string' && e.timeSlot.trim()
        ? e.timeSlot.trim()
        : (DEFAULT_TIME_SLOTS[period] ?? '');

      dataToInsert.push({
        courseId: courseRecord.id,
        facultyId: resolvedFacultyId,
        departmentId: dept.id,
        semester: parsedSemester,
        section: targetSection,
        dayOfWeek: normalizedDay,
        period,
        timeSlot,
        roomNumber: resolvedRoom,
      });
    }

    // Verify all referenced faculty IDs actually exist in DB (prevent FK 500 errors)
    const candidateFacultyIds = Array.from(new Set(dataToInsert.map((d) => d.facultyId)));
    const allFaculties = candidateFacultyIds.length > 0
      ? await prisma.faculty.findMany({
          where: { id: { in: candidateFacultyIds } },
          include: { user: true },
        })
      : [];
    const facultyMap = new Map(allFaculties.map((f) => [f.id, f]));

    for (const item of dataToInsert) {
      if (!facultyMap.has(item.facultyId)) {
        return res.status(400).json({
          success: false,
          message: `Invalid faculty assignment "${item.facultyId}" on ${item.dayOfWeek}, Period ${item.period}.`,
        });
      }
    }

    // 1. Check for internal conflicts within the submitted payload
    const seenSectionSlots = new Set<string>();
    const seenFacultySlots = new Set<string>();
    const seenRoomSlots = new Set<string>();

    for (const item of dataToInsert) {
      const sectionKey = `${item.dayOfWeek}_${item.period}`;
      if (seenSectionSlots.has(sectionKey)) {
        return res.status(400).json({
          success: false,
          message: `Conflict in submitted schedule: Multiple lectures assigned to ${item.dayOfWeek}, Period ${item.period} for Section ${targetSection}.`,
        });
      }
      seenSectionSlots.add(sectionKey);

      const facultyKey = `${item.dayOfWeek}_${item.period}_${item.facultyId}`;
      if (seenFacultySlots.has(facultyKey)) {
        const facName = facultyMap.get(item.facultyId)?.user?.name || 'A faculty member';
        return res.status(400).json({
          success: false,
          message: `Conflict in submitted schedule: ${facName} is assigned to multiple lectures on ${item.dayOfWeek}, Period ${item.period}.`,
        });
      }
      seenFacultySlots.add(facultyKey);

      const roomKey = `${item.dayOfWeek}_${item.period}_${item.roomNumber.toLowerCase()}`;
      if (seenRoomSlots.has(roomKey)) {
        return res.status(400).json({
          success: false,
          message: `Conflict in submitted schedule: Room ${item.roomNumber} is assigned to multiple lectures on ${item.dayOfWeek}, Period ${item.period}.`,
        });
      }
      seenRoomSlots.add(roomKey);
    }

    // 2. Transactional conflict verification & atomic replacement
    const txResult = await prisma.$transaction(async (tx) => {
      if (dataToInsert.length > 0) {
        const facultyConflictClauses = dataToInsert.map((item) => ({
          dayOfWeek: item.dayOfWeek,
          period: item.period,
          facultyId: item.facultyId,
        }));

        const facultyConflicts = await tx.timetableEntry.findMany({
          where: {
            OR: facultyConflictClauses,
            NOT: {
              departmentId: dept.id,
              semester: parsedSemester,
              section: targetSection,
            },
          },
          include: {
            faculty: { include: { user: true } },
            course: true,
          },
        });

        if (facultyConflicts.length > 0) {
          const conflict = facultyConflicts[0];
          const facName = conflict.faculty?.user?.name || 'This faculty member';
          return {
            conflictStatus: 409 as const,
            message: `Scheduling conflict: ${facName} is already assigned to ${conflict.course?.code || 'another lecture'} on ${conflict.dayOfWeek}, Period ${conflict.period} (Semester ${conflict.semester}, Section ${conflict.section}).`,
          };
        }

        const roomConflictClauses = dataToInsert.map((item) => ({
          dayOfWeek: item.dayOfWeek,
          period: item.period,
          roomNumber: { equals: item.roomNumber, mode: 'insensitive' as const },
        }));

        const roomConflicts = await tx.timetableEntry.findMany({
          where: {
            OR: roomConflictClauses,
            NOT: {
              departmentId: dept.id,
              semester: parsedSemester,
              section: targetSection,
            },
          },
          include: {
            department: true,
          },
        });

        if (roomConflicts.length > 0) {
          const roomConflict = roomConflicts[0];
          const deptLabel = roomConflict.department?.name ? ` (${roomConflict.department.name})` : '';
          return {
            conflictStatus: 409 as const,
            message: `Room ${roomConflict.roomNumber} is already assigned on ${roomConflict.dayOfWeek}, Period ${roomConflict.period} (Semester ${roomConflict.semester}, Section ${roomConflict.section}${deptLabel}). Choose another room or resolve the conflicting lecture.`,
          };
        }
      }

      await tx.timetableEntry.deleteMany({
        where: {
          departmentId: dept.id,
          semester: parsedSemester,
          section: targetSection,
        },
      });

      if (dataToInsert.length > 0) {
        await tx.timetableEntry.createMany({
          data: dataToInsert,
        });
      }

      const savedEntries = await tx.timetableEntry.findMany({
        where: {
          departmentId: dept.id,
          semester: parsedSemester,
          section: targetSection,
        },
        include: {
          course: true,
          faculty: { include: { user: true } },
        },
        orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
      });

      return { conflictStatus: null, savedEntries };
    });

    if (txResult.conflictStatus === 409) {
      return res.status(409).json({
        success: false,
        message: txResult.message,
      });
    }

    res.json({
      success: true,
      message: `Timetable for Semester ${parsedSemester} Section ${targetSection} saved successfully (${dataToInsert.length} lectures scheduled)`,
      count: dataToInsert.length,
      entries: (txResult.savedEntries ?? []).map(formatTimetableEntry),
    });
  } catch (error: any) {
    console.error('Failed to save timetable', error);
    if (error?.code === 'P2002') {
      const target = error?.meta?.target;
      const targetStr = Array.isArray(target) ? target.join(', ') : (error.message || '');
      if (targetStr.includes('roomNumber') || targetStr.includes('TimetableEntry_dayOfWeek_period_roomNumber_key')) {
        return res.status(409).json({
          success: false,
          message: 'Room assignment conflict: The specified room is already assigned on this day and period. Choose another room or resolve the conflicting lecture.',
        });
      }
      if (targetStr.includes('facultyId') || targetStr.includes('TimetableEntry_dayOfWeek_period_facultyId_key')) {
        return res.status(409).json({
          success: false,
          message: 'Scheduling conflict: The assigned faculty member is already booked on this day and period in another section. Choose an available faculty member.',
        });
      }
      if (targetStr.includes('section') || targetStr.includes('TimetableEntry_dayOfWeek_period_section_semester_departmentId_key')) {
        return res.status(409).json({
          success: false,
          message: 'Scheduling conflict: This section already has a lecture scheduled for this period.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'A scheduling conflict occurred with an existing timetable entry. Please verify room, faculty, and time slot availability.',
      });
    }
    if (error?.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Invalid course, faculty, or department reference in timetable entries.',
      });
    }
    res.status(500).json({ success: false, message: 'Server error saving timetable' });
  }
};

export const deleteTimetableEntry = async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthRequest;
    const callerId = authReq.user?.id;
    if (!callerId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const activeRoles = await getUserActiveRoles(callerId);
    if (!activeRoles.includes('admin') && !activeRoles.includes('hod')) {
      return res.status(403).json({ success: false, message: 'Forbidden: Insufficient privileges' });
    }

    const paramId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const fallbackId =
      (typeof req.body?.id === 'string' ? req.body.id.trim() : '') ||
      (typeof req.query?.id === 'string' ? req.query.id.trim() : '');
    const targetId = paramId || fallbackId;

    let entryToDelete = null;

    if (targetId) {
      entryToDelete = await prisma.timetableEntry.findUnique({
        where: { id: targetId },
        include: {
          course: true,
          faculty: { include: { user: true } },
          department: { include: { headOfDepartment: { select: { userId: true } } } },
        },
      });
    } else {
      const { dayOfWeek, period, semester, section, department } = {
        ...(req.query as Record<string, unknown>),
        ...(typeof req.body === 'object' && req.body !== null ? req.body : {}),
      };
      if (!dayOfWeek || !period || !semester || !section || !department) {
        return res.status(400).json({
          success: false,
          message: 'Provide a timetable entry ID or complete schedule coordinates (dayOfWeek, period, semester, section, department).',
        });
      }

      const normalizedDay = normalizeDayOfWeek(dayOfWeek);
      const parsedPeriod = parsePositiveInt(period, 1, 10);
      const parsedSemester = parsePositiveInt(semester, 1, 12);
      const trimmedSection = String(section).trim();

      if (!normalizedDay || parsedPeriod === null || parsedSemester === null || !trimmedSection) {
        return res.status(400).json({
          success: false,
          message: 'Invalid schedule coordinates for lecture deletion.',
        });
      }

      const dept = await resolveDepartment(department);
      if (dept) {
        entryToDelete = await prisma.timetableEntry.findFirst({
          where: {
            dayOfWeek: normalizedDay,
            period: parsedPeriod,
            semester: parsedSemester,
            section: trimmedSection,
            departmentId: dept.id,
          },
          include: {
            course: true,
            faculty: { include: { user: true } },
            department: { include: { headOfDepartment: { select: { userId: true } } } },
          },
        });
      }
    }

    if (!entryToDelete) {
      return res.status(404).json({ success: false, message: 'Timetable lecture entry not found' });
    }

    const authorized = await isCallerAuthorizedForDepartment(
      authReq,
      entryToDelete.departmentId,
      entryToDelete.department?.headOfDepartment?.userId,
    );
    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to delete timetable lectures for this department',
      });
    }

    await prisma.timetableEntry.delete({
      where: { id: entryToDelete.id },
    });

    return res.json({
      success: true,
      message: 'Lecture deleted successfully from timetable',
      deletedEntry: {
        id: entryToDelete.id,
        courseCode: entryToDelete.course?.code,
        courseName: entryToDelete.course?.name,
        facultyName: entryToDelete.faculty?.user?.name,
        dayOfWeek: entryToDelete.dayOfWeek,
        period: entryToDelete.period,
        roomNumber: entryToDelete.roomNumber,
        semester: entryToDelete.semester,
        section: entryToDelete.section,
      },
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Timetable lecture entry not found' });
    }
    console.error('Failed to delete timetable entry:', error);
    return res.status(500).json({ success: false, message: 'Server error while deleting timetable lecture' });
  }
};

export const exportTimetable = async (req: Request, res: Response) => {
  try {
    const { department, semester, section } = req.query;
    if (!department || !semester || !section) {
      return res.status(400).json({ success: false, message: 'Missing department, semester, or section' });
    }

    const parsedSemester = parsePositiveInt(semester, 1, 12);
    if (parsedSemester === null) {
      return res.status(400).json({ success: false, message: 'Invalid semester parameter' });
    }

    const dept = await resolveDepartment(department);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });

    const entries = await prisma.timetableEntry.findMany({
      where: {
        departmentId: dept.id,
        semester: parsedSemester,
        section: String(section).trim(),
      },
      include: { course: true, faculty: { include: { user: true } } },
      orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
    });

    const csvRows = [
      ['Day', 'Period', 'TimeSlot', 'Course Code', 'Course Name', 'Faculty', 'Room', 'Section'],
    ];

    entries.forEach((e) => {
      csvRows.push([
        escapeCsvCell(e.dayOfWeek),
        escapeCsvCell(e.period),
        escapeCsvCell(e.timeSlot),
        escapeCsvCell(e.course.code),
        escapeCsvCell(e.course.name),
        escapeCsvCell(e.faculty.user?.name || e.faculty.employeeCode),
        escapeCsvCell(e.roomNumber),
        escapeCsvCell(e.section),
      ]);
    });

    const csvContent = csvRows.map((row) => row.join(',')).join('\n');
    const safeFileName = `timetable_${dept.code}_S${parsedSemester}_Sec${String(section).trim().replace(/[^a-zA-Z0-9_-]/g, '')}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.send(csvContent);
  } catch (error) {
    console.error('Failed to export timetable:', error);
    res.status(500).json({ success: false, message: 'Server error generating timetable export' });
  }
};
