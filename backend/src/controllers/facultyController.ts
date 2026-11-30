import { Request, Response } from 'express';
import prisma from '../config/db';
import { AuthRequest } from '../middlewares/authMiddleware';
import { ProvisioningError, provisionUserAccount } from '../services/provisioningService';

export const getFacultyList = async (req: AuthRequest, res: Response) => {
  try {
    const { department, search } = req.query;
    let whereClause: any = {};
    if (department) whereClause.departmentId = department;
    if (search) {
      whereClause.OR = [
        { employeeCode: { contains: search as string, mode: 'insensitive' } },
        { user: { name: { contains: search as string, mode: 'insensitive' } } }
      ];
    }

    const faculty = await prisma.faculty.findMany({
      where: whereClause,
      include: {
        user: { select: { campusId: true, name: true, email: true, phone: true, avatarUrl: true } },
        department: { select: { name: true } }
      }
    });

    const formatted = (faculty as any[]).map((f: any) => ({
      id: f.id,
      campusId: f.user?.campusId,
      employeeCode: f.employeeCode,
      name: f.user?.name,
      email: f.user?.email,
      phone: f.user?.phone,
      department: f.department.name,
      designation: f.designation,
      qualification: f.qualification,
      weeklyWorkloadHours: f.weeklyWorkloadHours,
      leaveBalance: f.leaveBalance,
      avatarUrl: f.user?.avatarUrl
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const createFaculty = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, phone, department, departmentId, designation, qualification, employeeCode } = req.body;

    const result = await provisionUserAccount({
      name,
      email,
      phone,
      role: 'faculty',
      departmentId,
      department,
      fallbackUserId: req.user?.id,
      employeeCode,
      designation,
      qualification,
    });

    res.status(201).json({
      id: result.facultyProfile?.id,
      campusId: result.user.campusId,
      employeeCode: result.facultyProfile?.employeeCode,
      name: result.user.name,
      email: result.user.email,
      department: result.facultyProfile?.department.name,
      designation: result.facultyProfile?.designation,
      credentials: result.credentials,
    });
  } catch (error: any) {
    console.error('Failed to create faculty:', error);
    if (error instanceof ProvisioningError) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    if (error.code === 'P2002') {
      return res.status(400).json({ success: false, message: 'A user with this email or phone already exists.' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getFacultyById = async (req: AuthRequest, res: Response) => {
  try {
    let facultyId = req.params.id;
    if (facultyId === 'me') {
      const own = await prisma.faculty.findUnique({
        where: { userId: req.user?.id },
        include: { user: true, department: true }
      });
      if (!own) return res.status(404).json({ success: false, message: 'Faculty profile not found' });
      return res.json({
        id: own.id,
        campusId: own.user.campusId,
        employeeCode: own.employeeCode,
        name: own.user.name,
        email: own.user.email,
        phone: own.user.phone,
        department: own.department.name,
        designation: own.designation,
        qualification: own.qualification,
        weeklyWorkloadHours: own.weeklyWorkloadHours,
        leaveBalance: own.leaveBalance,
        avatarUrl: own.user.avatarUrl
      });
    }

    const faculty = await prisma.faculty.findUnique({
      where: { id: facultyId },
      include: { user: true, department: true }
    });
    
    if (!faculty) return res.status(404).json({ success: false, message: 'Not found' });
    
    res.json({
      id: faculty.id,
      campusId: faculty.user.campusId,
      employeeCode: faculty.employeeCode,
      name: faculty.user.name,
      email: faculty.user.email,
      phone: faculty.user.phone,
      department: faculty.department.name,
      designation: faculty.designation,
      qualification: faculty.qualification,
      weeklyWorkloadHours: faculty.weeklyWorkloadHours,
      leaveBalance: faculty.leaveBalance,
      avatarUrl: faculty.user.avatarUrl
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const updateFaculty = async (req: AuthRequest, res: Response) => {
  try {
    const { name, phone, designation, qualification } = req.body;
    
    const faculty = await prisma.faculty.findUnique({ where: { id: req.params.id } });
    if (!faculty) return res.status(404).json({ success: false, message: 'Not found' });

    const isPrivileged = req.user?.role === 'admin' || req.user?.role === 'hod' ||
      req.user?.roles?.some(r => ['admin', 'hod'].includes(r));

    // Non-privileged faculty can only update their own profile and cannot change designation
    if (!isPrivileged) {
      if (faculty.userId !== req.user?.id) {
        return res.status(403).json({ success: false, message: 'Access denied: Faculty may only update their own profile' });
      }

      await prisma.user.update({
        where: { id: faculty.userId },
        data: { ...(phone ? { phone } : {}) }
      });

      const updated = await prisma.faculty.update({
        where: { id: req.params.id },
        data: { ...(qualification ? { qualification } : {}) },
        include: { user: true }
      });

      return res.json({ id: updated.id, name: updated.user.name, designation: updated.designation });
    }

    // Admin / HOD privileged update
    await prisma.user.update({
      where: { id: faculty.userId },
      data: { ...(name ? { name } : {}), ...(phone ? { phone } : {}) }
    });

    const updated = await prisma.faculty.update({
      where: { id: req.params.id },
      data: { ...(designation ? { designation } : {}), ...(qualification ? { qualification } : {}) },
      include: { user: true }
    });

    res.json({ id: updated.id, name: updated.user.name, designation: updated.designation });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getFacultyWorkload = async (req: AuthRequest, res: Response) => {
  try {
    const timetables = await prisma.timetableEntry.findMany({
      where: { facultyId: req.params.id },
      include: { course: true }
    });

    const workloadMap = new Map<string, any>();
    for (const t of timetables) {
      const key = `${t.courseId}-${t.section}`;
      if (!workloadMap.has(key)) {
        const totalStudents = await prisma.student.count({
          where: {
            departmentId: t.course.departmentId,
            semester: t.semester,
            section: t.section
          }
        });

        workloadMap.set(key, {
          courseCode: t.course.code,
          courseName: t.course.name,
          section: t.section,
          hoursPerWeek: 0,
          roomNumber: t.roomNumber,
          totalStudents
        });
      }
      const existing = workloadMap.get(key);
      existing.hoursPerWeek += 1;
      workloadMap.set(key, existing);
    }

    res.json(Array.from(workloadMap.values()));
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getLeaveRequests = async (req: AuthRequest, res: Response) => {
  try {
    const faculty = await prisma.faculty.findUnique({ where: { id: req.params.id } });
    if (!faculty) return res.status(404).json({ success: false, message: 'Faculty not found' });

    const isPrivileged = req.user?.role === 'admin' || req.user?.role === 'hod' ||
      req.user?.roles?.some(r => ['admin', 'hod'].includes(r));

    if (!isPrivileged && faculty.userId !== req.user?.id) {
      return res.status(403).json({ success: false, message: 'Access denied: Faculty may only view their own leaves' });
    }

    const leaves = await prisma.leaveRequest.findMany({
      where: { facultyId: req.params.id }
    });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const createLeaveRequest = async (req: AuthRequest, res: Response) => {
  try {
    const faculty = await prisma.faculty.findUnique({ where: { id: req.params.id } });
    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty not found' });
    }

    const isPrivileged =
      req.user?.role === 'admin' ||
      req.user?.role === 'hod' ||
      req.user?.roles?.some((r) => ['admin', 'hod'].includes(r));

    if (!isPrivileged && faculty.userId !== req.user?.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Faculty may only submit their own leave requests',
      });
    }

    const { type, fromDate, toDate, days, reason } = req.body;
    if (!type || !String(type).trim() || !fromDate || !toDate || !reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Leave type, start date, end date, and reason are required',
      });
    }

    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid leave dates provided' });
    }
    if (end < start) {
      return res.status(400).json({
        success: false,
        message: 'End date cannot be earlier than start date',
      });
    }

    const parsedDays = Number(days);
    const computedDays =
      Number.isInteger(parsedDays) && parsedDays > 0
        ? parsedDays
        : Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    const leave = await prisma.leaveRequest.create({
      data: {
        facultyId: faculty.id,
        type: String(type).trim(),
        fromDate: start,
        toDate: end,
        days: computedDays,
        reason: String(reason).trim(),
        status: 'pending',
      },
    });

    res.status(201).json(leave);
  } catch (error) {
    console.error('[FacultyController] createLeaveRequest error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteFaculty = async (req: AuthRequest, res: Response) => {
  try {
    const faculty = await prisma.faculty.findUnique({ where: { id: req.params.id } });
    if (!faculty) return res.status(404).json({ success: false, message: 'Faculty not found' });

    // Deleting the user will cascade and delete the faculty profile
    await prisma.user.delete({ where: { id: faculty.userId } });

    res.json({ success: true, message: 'Faculty deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete faculty' });
  }
};
