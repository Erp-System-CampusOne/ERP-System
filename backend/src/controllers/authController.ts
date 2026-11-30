import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import prisma from '../config/db';
import { verifyCredentials, updatePasswordSynchronized } from '../services/credentialService';
import { createSession, revokeSession } from '../services/sessionService';
import { getUserActiveRoles } from '../services/roleService';
import { AuthRequest } from '../middlewares/authMiddleware';
import { isEmailConfigured, sendPasswordResetEmail } from '../services/emailService';

const JWT_SECRET = process.env.JWT_SECRET as string;
const DUMMY_HASH = '$2a$10$abcdefghijklmnopqrstuvwxyzABCDEF1234567890abcdefghijklm';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESET_TOKEN_HEX_REGEX = /^[0-9a-f]{64}$/i;
const PENDING_STATUSES: string[] = ['pending_approval', 'pending'];
const APPROVED_STATUSES: string[] = ['approved', 'reset_link_sent', 'completed'];
const APPROVER_ROLES = new Set(['admin', 'hod', 'management']);
const GENERIC_RECOVERY_RESPONSE =
  'If your Campus ID and registered email match an active account, your recovery request has been submitted to your institutional superior for review and approval.';

const PROFILE_USER_SELECT = {
  id: true,
  campusId: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  phone: true,
  studentProfile: {
    select: {
      id: true,
      rollNumber: true,
      departmentId: true,
      department: { select: { name: true } },
      semester: true,
      section: true,
      degree: true,
      batch: true,
      cgpa: true,
      attendancePercentage: true,
      feeStatus: true,
    }
  },
  facultyProfile: {
    select: {
      id: true,
      employeeCode: true,
      departmentId: true,
      department: { select: { name: true } },
      designation: true,
      qualification: true,
      weeklyWorkloadHours: true,
      leaveBalance: true,
    }
  },
} as const;

interface ApproverCallerContext {
  callerId: string;
  callerName: string;
  activeRoles: string[];
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isHod: boolean;
  isInstitutionHod: boolean;
  hodDeptId: string | null;
  isManagement: boolean;
}

async function getActiveUsersByRoleCode(roleCode: string, excludeUserId?: string) {
  const canonicalAssignments = await prisma.userRoleAssignment.findMany({
    where: {
      isActive: true,
      role: { code: roleCode },
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
    },
    include: { user: true },
  });

  if (canonicalAssignments.length > 0) {
    return canonicalAssignments
      .map((a) => a.user)
      .sort((a, b) => a.campusId.localeCompare(b.campusId));
  }

  return prisma.user.findMany({
    where: {
      role: roleCode as any,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
    orderBy: { campusId: 'asc' },
  });
}

async function isUserActiveInstitutionHod(userId: string): Promise<boolean> {
  const record = await prisma.institutionHodAssignment.findFirst({
    where: { userId, isActive: true },
    select: { id: true },
  });
  return Boolean(record);
}

async function getApproverCallerContext(callerId: string): Promise<ApproverCallerContext | null> {
  const activeRoles = await getUserActiveRoles(callerId);
  if (!activeRoles.some((r) => APPROVER_ROLES.has(r))) {
    return null;
  }

  const callerUser = await prisma.user.findUnique({
    where: { id: callerId },
    select: {
      id: true,
      name: true,
      campusId: true,
      facultyProfile: { select: { departmentId: true } },
    },
  });
  if (!callerUser) return null;

  const isAdmin = activeRoles.includes('admin');
  const isHod = activeRoles.includes('hod');
  const isManagement = activeRoles.includes('management');

  let isPrimaryAdmin = false;
  if (isAdmin) {
    const admins = await getActiveUsersByRoleCode('admin');
    isPrimaryAdmin = admins.length === 0 || admins[0].id === callerId;
  }

  let isInstitutionHod = false;
  if (isHod) {
    if (await isUserActiveInstitutionHod(callerId)) {
      isInstitutionHod = true;
    } else {
      const anyActiveInstitutionHod = await prisma.institutionHodAssignment.findFirst({
        where: { isActive: true },
        select: { id: true },
      });
      if (!anyActiveInstitutionHod && !callerUser.facultyProfile?.departmentId) {
        isInstitutionHod = true;
      }
    }
  }

  return {
    callerId,
    callerName: callerUser.name || callerId,
    activeRoles,
    isAdmin,
    isPrimaryAdmin,
    isHod,
    isInstitutionHod,
    hodDeptId: callerUser.facultyProfile?.departmentId || null,
    isManagement,
  };
}

function buildRecoveryScopeWhere(
  ctx: ApproverCallerContext,
  options: { excludeSelf?: boolean } = {},
): Prisma.PasswordRecoveryRequestWhereInput {
  const roleScopes: Prisma.PasswordRecoveryRequestWhereInput[] = [];

  if (ctx.isAdmin) {
    if (ctx.isPrimaryAdmin) {
      roleScopes.push({});
    } else {
      roleScopes.push({
        OR: [
          { approverUserId: ctx.callerId },
          { approverUserId: null },
        ],
      });
    }
  }

  if (ctx.isHod) {
    const hodOr: Prisma.PasswordRecoveryRequestWhereInput[] = [{ approverUserId: ctx.callerId }];
    if (ctx.isInstitutionHod) {
      hodOr.push({ targetUser: { role: { in: ['student', 'faculty'] } } });
    } else if (ctx.hodDeptId) {
      hodOr.push(
        { targetUser: { studentProfile: { departmentId: ctx.hodDeptId } } },
        { targetUser: { facultyProfile: { departmentId: ctx.hodDeptId } } },
      );
    }
    roleScopes.push({ OR: hodOr });
  }

  if (ctx.isManagement) {
    roleScopes.push({
      OR: [
        { approverUserId: ctx.callerId },
        { targetUser: { role: 'hod' } },
      ],
    });
  }

  const baseScope: Prisma.PasswordRecoveryRequestWhereInput =
    roleScopes.length === 1 ? roleScopes[0] : { OR: roleScopes };

  if (options.excludeSelf) {
    return {
      AND: [baseScope, { targetUserId: { not: ctx.callerId } }],
    };
  }
  return baseScope;
}

export const loginUser = async (req: Request, res: Response) => {
  try {
    const { identifier, campusId, password, role, email, username, rollNumber, phone } = req.body;

    const rawId = (campusId || identifier || '').trim();

    if (!rawId || !password) {
      if (email || username || rollNumber || phone) {
        return res.status(400).json({
          success: false,
          message: 'Login requires Campus ID and password. Alternative identifiers (email, roll number, username, phone number) are not permitted.'
        });
      }
      return res.status(400).json({ success: false, message: 'Campus ID and password are required' });
    }

    if (rawId.includes('@')) {
      return res.status(401).json({
        success: false,
        message: 'Email login is disabled. Please log in using your Campus ID (e.g., COID1001).'
      });
    }

    if (!/^COID\d+$/i.test(rawId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Campus ID or password'
      });
    }

    // Step 1: Concurrency-safe credential verification & lockout enforcement
    const verifyResult = await verifyCredentials(rawId, password);

    if (!verifyResult.success) {
      if (verifyResult.locked) {
        return res.status(403).json({
          success: false,
          message: verifyResult.error || 'Account temporarily locked. Please try again later.'
        });
      }
      return res.status(401).json({ success: false, message: verifyResult.error || 'Invalid Campus ID or password' });
    }

    const user = verifyResult.user!;

    // Step 2: Canonical role resolution
    const activeRoles = await getUserActiveRoles(user.id);

    // Optional client-requested role validation
    if (role && !activeRoles.includes(role)) {
      return res.status(403).json({ success: false, message: 'Invalid role for this user' });
    }

    const primaryRole = activeRoles.includes(user.role) ? user.role : (activeRoles[0] || user.role);

    // Step 3: Server-side session creation
    const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || undefined;
    const userAgent = req.headers['user-agent'] || undefined;

    const { sessionId } = await createSession(user.id, {
      ipAddress,
      userAgent
    });

    // Step 4: Mint enhanced JWT with canonical claims + legacy backward compatibility
    const token = jwt.sign(
      {
        id: user.id,
        role: primaryRole,
        roles: activeRoles,
        sid: sessionId,
        ver: 1
      },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    // Step 5: Fetch full user profile for frontend response contract
    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: PROFILE_USER_SELECT
    });

    res.json({
      token,
      user: {
        ...fullUser,
        role: primaryRole,
        roles: activeRoles
      }
    });
  } catch (error: any) {
    console.error(`[AuthController] Login error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
};

export const logoutUser = async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = req.user?.sessionId;

    if (sessionId) {
      await revokeSession(sessionId, 'user_logout');
    }

    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error: any) {
    console.error(`[AuthController] Logout error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error during logout' });
  }
};

export const getCurrentUser = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Not authenticated' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: PROFILE_USER_SELECT
    });

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const activeRoles = await getUserActiveRoles(userId);
    const primaryRole = activeRoles.includes(user.role) ? user.role : (activeRoles[0] || user.role);

    res.json({
      ...user,
      role: primaryRole,
      roles: activeRoles
    });
  } catch (error: any) {
    console.error(`[AuthController] getCurrentUser error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Records system activity / audit log entry.
 */
export async function logAuditActivity(
  action: string,
  description: string,
  type: 'info' | 'success' | 'warning' | 'destructive' = 'info'
) {
  try {
    await prisma.systemActivity.create({
      data: {
        action,
        description,
        type,
        timestamp: new Date()
      }
    });
  } catch (e: any) {
    console.warn(`[AuditLog] System activity recording note: ${e.message}`);
  }
}

/**
 * Masks an email address for safe display (e.g. s*****v@campus.edu).
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return email || '******';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  const first = local[0];
  const last = local[local.length - 1];
  const starsCount = Math.min(5, Math.max(3, local.length - 2));
  return `${first}${'*'.repeat(starsCount)}${last}@${domain}`;
}

/**
 * Resolves the authorized superior responsible for approving password recovery requests
 * according to the institutional hierarchy:
 *  - Student -> HOD of department
 *  - Faculty -> HOD of department (if HOD -> Principal / Director)
 *  - HOD -> Principal / Director (Management)
 *  - Non-teaching staff -> HR / Admin
 *  - Admin -> Super Admin
 *  - Super Admin -> Designated IT administrator / recovery authority
 * Self-approval is strictly forbidden under all circumstances.
 */
export async function resolveAuthorizedSuperior(targetUser: any): Promise<any | null> {
  const targetId = targetUser.id;
  const activeRoles = targetId ? await getUserActiveRoles(targetId) : [];
  const effectiveRoles = new Set<string>(activeRoles);
  if (targetUser.role) effectiveRoles.add(targetUser.role);

  const isTargetHod =
    effectiveRoles.has('hod') || (targetId ? await isUserActiveInstitutionHod(targetId) : false);

  // 1. Management / Super-executive -> Admin (or peer management)
  if (effectiveRoles.has('management')) {
    const admins = await getActiveUsersByRoleCode('admin', targetId);
    if (admins.length > 0) return admins[admins.length - 1];
    const mgmtPeers = await getActiveUsersByRoleCode('management', targetId);
    return mgmtPeers[0] || null;
  }

  // 2. Administrator -> Another Administrator (Primary / IT Recovery Admin) or Management
  if (effectiveRoles.has('admin')) {
    const otherAdmins = await getActiveUsersByRoleCode('admin', targetId);
    if (otherAdmins.length > 0) return otherAdmins[0];
    const mgmtUsers = await getActiveUsersByRoleCode('management', targetId);
    return mgmtUsers[0] || null;
  }

  // 3. HOD -> Management (Principal / Director)
  if (isTargetHod) {
    const mgmtUsers = await getActiveUsersByRoleCode('management', targetId);
    if (mgmtUsers.length > 0) return mgmtUsers[0];

    const principalFaculty = await prisma.faculty.findFirst({
      where: {
        userId: { not: targetId },
        OR: [
          { designation: { contains: 'Principal', mode: 'insensitive' } },
          { designation: { contains: 'Director', mode: 'insensitive' } }
        ]
      },
      include: { user: true }
    });
    return principalFaculty?.user || null;
  }

  // 4. Non-teaching staff (finance_officer, librarian, analytics, examiner) -> HR / Admin
  if (['finance_officer', 'librarian', 'analytics', 'examiner'].some((r) => effectiveRoles.has(r))) {
    const admins = await getActiveUsersByRoleCode('admin', targetId);
    const hrAdmin = admins.find(
      (a) => a.name.toLowerCase().includes('hr') || a.email.toLowerCase().includes('hr')
    );
    return hrAdmin || admins[0] || null;
  }

  // 5. Student or Teaching Faculty -> Department HOD or Single Institution-Wide HOD
  if (effectiveRoles.has('student') || effectiveRoles.has('faculty')) {
    let deptId = effectiveRoles.has('student')
      ? targetUser.studentProfile?.departmentId
      : targetUser.facultyProfile?.departmentId;

    if (!deptId && effectiveRoles.has('student')) {
      const studentRec = await prisma.student.findUnique({ where: { userId: targetId } });
      deptId = studentRec?.departmentId;
    }
    if (!deptId && effectiveRoles.has('faculty')) {
      const facultyRec = await prisma.faculty.findUnique({ where: { userId: targetId } });
      deptId = facultyRec?.departmentId;
    }

    // Prefer the Single Institution-Wide HOD governing all departments when assigned
    const activeInstHod = await prisma.institutionHodAssignment.findFirst({
      where: { isActive: true, userId: { not: targetId } },
      include: { user: true }
    });
    if (activeInstHod?.user) {
      const hodRoles = await getUserActiveRoles(activeInstHod.user.id);
      if (hodRoles.includes('hod')) {
        return activeInstHod.user;
      }
    }

    if (deptId) {
      const dept = await prisma.department.findUnique({
        where: { id: deptId },
        include: { headOfDepartment: { include: { user: true } } }
      });

      if (effectiveRoles.has('faculty') && dept?.headOfDepartment?.userId === targetId) {
        const mgmtUsers = await getActiveUsersByRoleCode('management', targetId);
        if (mgmtUsers.length > 0) return mgmtUsers[0];
        return null;
      }

      if (dept?.headOfDepartment?.user && dept.headOfDepartment.user.id !== targetId) {
        return dept.headOfDepartment.user;
      }

      const deptHodUser = await prisma.user.findFirst({
        where: {
          role: 'hod',
          id: { not: targetId },
          facultyProfile: { departmentId: deptId }
        }
      });
      if (deptHodUser) return deptHodUser;
    }

    return null;
  }

  const fallbackAdmins = await getActiveUsersByRoleCode('admin', targetId);
  return fallbackAdmins[0] || null;
}

/**
 * Handles password recovery request.
 * Enforces dual verification of Campus ID (COID####) AND registered email.
 * Initiates the mandatory superior approval workflow (student/faculty -> HOD -> Admin).
 * Always returns HTTP 200 with a uniform generic message after syntax validation to prevent enumeration.
 */
export const requestPasswordReset = async (req: Request, res: Response) => {
  try {
    const rawCampusId = (req.body.campusId || req.body.identifier || '').trim();
    const rawEmail = (req.body.email || '').trim();
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';

    if (!rawCampusId || !rawEmail) {
      return res.status(400).json({
        success: false,
        message: 'Both Campus ID (COID####) and registered email address are required.'
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid registered email address.'
      });
    }

    // Look up user by canonical Campus ID
    const user = await prisma.user.findFirst({
      where: {
        campusId: { equals: rawCampusId, mode: 'insensitive' }
      },
      include: {
        studentProfile: { include: { department: true } },
        facultyProfile: { include: { department: true } }
      }
    });

    // Constant-work mitigation & enumeration-safe uniform 200 on non-existent user or mismatched email
    if (!user || user.email.toLowerCase() !== rawEmail.toLowerCase()) {
      await bcrypt.compare('dummy-timing-probe', DUMMY_HASH);
      return res.status(200).json({
        success: true,
        message: GENERIC_RECOVERY_RESPONSE
      });
    }

    // Resolve designated institutional superior for approval
    const approver = await resolveAuthorizedSuperior(user);

    if (!approver || approver.id === user.id) {
      console.warn(`[AuthController] Password reset unroutable for ${user.campusId}: no eligible independent superior assigned`);
      await logAuditActivity(
        'PASSWORD_RESET_UNROUTABLE',
        `Password recovery request for ${user.name} (${user.campusId}) could not be routed to an independent superior.`,
        'warning'
      );
      return res.status(200).json({
        success: true,
        message: GENERIC_RECOVERY_RESPONSE
      });
    }

    const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || undefined;
    const userAgent = req.headers['user-agent'] || undefined;

    // Supersede any prior pending recovery requests for this user
    await prisma.passwordRecoveryRequest.updateMany({
      where: { targetUserId: user.id, status: { in: PENDING_STATUSES } },
      data: { status: 'expired' }
    });

    // Create the persisted recovery request in pending_approval state
    await prisma.passwordRecoveryRequest.create({
      data: {
        targetUserId: user.id,
        campusId: user.campusId,
        email: user.email,
        status: 'pending_approval',
        approverUserId: approver.id,
        reason: reason ? reason.slice(0, 500) : 'Forgotten password',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24-hour request validity
        ipAddress,
        userAgent
      }
    });

    // Record audit activity
    await logAuditActivity(
      'PASSWORD_RESET_REQUESTED',
      `Password recovery request submitted for ${user.name} (${user.campusId}) - Approver: ${approver.name}`,
      'info'
    );

    return res.status(200).json({
      success: true,
      message: GENERIC_RECOVERY_RESPONSE
    });
  } catch (error: any) {
    console.error(`[AuthController] Password reset request error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error during password recovery request.' });
  }
};

/**
 * Retrieves the count of pending recovery requests assigned to the logged-in approver.
 */
export const getPendingRecoveryRequestsCount = async (req: AuthRequest, res: Response) => {
  try {
    const callerId = req.user?.id;
    const ctx = callerId ? await getApproverCallerContext(callerId) : null;

    if (!ctx) {
      return res.status(403).json({ success: false, count: 0, message: 'Unauthorized' });
    }

    const count = await prisma.passwordRecoveryRequest.count({
      where: {
        AND: [
          { status: { in: PENDING_STATUSES } },
          buildRecoveryScopeWhere(ctx, { excludeSelf: true }),
        ],
      },
    });

    return res.json({ success: true, count });
  } catch (error: any) {
    console.error(`[AuthController] getPendingRecoveryRequestsCount error: ${error.message}`);
    return res.status(500).json({ success: false, count: 0, message: 'Server error retrieving pending count.' });
  }
};

/**
 * Lists password recovery requests for authorized HODs, Administrators, and Management.
 * Filters by assigned scope, optional status, and search query, and returns scope-wide summary counts.
 */
export const listRecoveryRequests = async (req: AuthRequest, res: Response) => {
  try {
    const callerId = req.user?.id;
    const ctx = callerId ? await getApproverCallerContext(callerId) : null;

    if (!ctx) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: Only HODs, Administrators, and Management can review recovery requests.'
      });
    }

    const scopeWhere = buildRecoveryScopeWhere(ctx, { excludeSelf: false });

    // Compute scope-wide status summary across all statuses before tab/search filtering
    const groupedCounts = await prisma.passwordRecoveryRequest.groupBy({
      by: ['status'],
      where: scopeWhere,
      _count: { _all: true },
    });

    const summary = { total: 0, pending: 0, approved: 0, rejected: 0, expired: 0 };
    for (const row of groupedCounts) {
      const n = row._count._all;
      summary.total += n;
      if (PENDING_STATUSES.includes(row.status)) {
        summary.pending += n;
      } else if (APPROVED_STATUSES.includes(row.status)) {
        summary.approved += n;
      } else if (row.status === 'rejected') {
        summary.rejected += n;
      } else if (row.status === 'expired') {
        summary.expired += n;
      }
    }

    const { status, search } = req.query;
    const whereConditions: Prisma.PasswordRecoveryRequestWhereInput[] = [scopeWhere];

    // Status filter
    if (status && typeof status === 'string' && status !== 'all') {
      if (status === 'pending' || status === 'pending_approval') {
        whereConditions.push({ status: { in: PENDING_STATUSES } });
      } else if (status === 'approved') {
        whereConditions.push({ status: { in: APPROVED_STATUSES } });
      } else {
        whereConditions.push({ status });
      }
    }

    // Search filter by name or COID
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim();
      whereConditions.push({
        OR: [
          { campusId: { contains: q, mode: 'insensitive' } },
          { targetUser: { name: { contains: q, mode: 'insensitive' } } },
          { targetUser: { campusId: { contains: q, mode: 'insensitive' } } }
        ]
      });
    }

    const whereClause: Prisma.PasswordRecoveryRequestWhereInput =
      whereConditions.length === 1 ? whereConditions[0] : { AND: whereConditions };

    const requests = await prisma.passwordRecoveryRequest.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        targetUser: {
          select: {
            id: true,
            name: true,
            campusId: true,
            email: true,
            role: true,
            studentProfile: {
              select: {
                department: { select: { name: true } }
              }
            },
            facultyProfile: {
              select: {
                department: { select: { name: true } }
              }
            }
          }
        },
        approverUser: {
          select: { id: true, name: true, campusId: true, role: true }
        }
      }
    });

    const formattedRequests = requests.map((item) => {
      const masked = maskEmail(item.email);
      const deptName =
        item.targetUser?.studentProfile?.department?.name ||
        item.targetUser?.facultyProfile?.department?.name ||
        (item.targetUser?.role === 'admin' ? 'Administration' :
         item.targetUser?.role === 'management' ? 'Executive Management' :
         item.targetUser?.role === 'finance_officer' ? 'Finance & Accounts' :
         item.targetUser?.role === 'librarian' ? 'Central Library' :
         item.targetUser?.role === 'examiner' ? 'Examination Cell' :
         item.targetUser?.role === 'analytics' ? 'Institutional Research' :
         item.targetUser?.role === 'student' || item.targetUser?.role === 'faculty' ? 'Unassigned Department' : 'General Administration');

      return {
        id: item.id,
        targetUserId: item.targetUserId,
        campusId: item.campusId,
        email: masked,
        maskedEmail: masked,
        department: deptName,
        status: item.status,
        approverUserId: item.approverUserId,
        reason: item.reason,
        reviewNotes: item.reviewNotes,
        reviewedAt: item.reviewedAt,
        createdAt: item.createdAt,
        expiresAt: item.expiresAt,
        targetUser: item.targetUser
          ? {
              id: item.targetUser.id,
              name: item.targetUser.name,
              campusId: item.targetUser.campusId,
              email: maskEmail(item.targetUser.email),
              maskedEmail: maskEmail(item.targetUser.email),
              role: item.targetUser.role,
              department: deptName
            }
          : undefined,
        approverUser: item.approverUser
      };
    });

    return res.json({ success: true, requests: formattedRequests, summary });
  } catch (error: any) {
    console.error(`[AuthController] listRecoveryRequests error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error listing recovery requests.' });
  }
};

/**
 * Approves a pending password recovery request.
 * Enforces authorization, generates a single-use token, dispatches reset link directly
 * to user's registered email, records audit activity, and alerts user via notice.
 */
async function loadAndAuthorizePendingRecoveryRequest(
  callerId: string | undefined,
  requestId: string,
  actionLabel: 'approve' | 'reject',
) {
  if (!UUID_REGEX.test(requestId || '')) {
    return { errorStatus: 400, errorMessage: 'Invalid recovery request identifier.' } as const;
  }

  const ctx = callerId ? await getApproverCallerContext(callerId) : null;
  if (!ctx) {
    return {
      errorStatus: 403,
      errorMessage: `Unauthorized: Only authorized superiors can ${actionLabel} recovery requests.`,
    } as const;
  }

  const recoveryRequest = await prisma.passwordRecoveryRequest.findUnique({
    where: { id: requestId },
    include: {
      targetUser: {
        select: { id: true, name: true, campusId: true, email: true, role: true },
      },
    },
  });

  if (!recoveryRequest) {
    return { errorStatus: 404, errorMessage: 'Recovery request not found.' } as const;
  }

  if (recoveryRequest.targetUserId === callerId) {
    return {
      errorStatus: 403,
      errorMessage:
        actionLabel === 'approve'
          ? 'Self-approval is strictly forbidden. An independent superior must approve your recovery request.'
          : 'Self-rejection is not permitted.',
    } as const;
  }

  const inScope = await prisma.passwordRecoveryRequest.findFirst({
    where: {
      AND: [{ id: requestId }, buildRecoveryScopeWhere(ctx, { excludeSelf: true })],
    },
    select: { id: true },
  });

  if (!inScope) {
    return {
      errorStatus: 403,
      errorMessage: `Unauthorized: You are not authorized to ${actionLabel} this recovery request.`,
    } as const;
  }

  if (!PENDING_STATUSES.includes(recoveryRequest.status)) {
    return {
      errorStatus: 400,
      errorMessage: `Cannot ${actionLabel} request with current status: ${recoveryRequest.status}`,
    } as const;
  }

  if (new Date(recoveryRequest.expiresAt) < new Date()) {
    return {
      errorStatus: 400,
      errorMessage: 'This recovery request has expired. The user must submit a new request.',
    } as const;
  }

  return { ok: true, ctx, recoveryRequest } as const;
}

/**
 * Approves a pending password recovery request.
 * Enforces authorization, generates a single-use token, dispatches reset link directly
 * to user's registered email, and records audit activity.
 */
export const approveRecoveryRequest = async (req: AuthRequest, res: Response) => {
  try {
    const authCheck = await loadAndAuthorizePendingRecoveryRequest(
      req.user?.id,
      req.params.id,
      'approve',
    );
    if (!authCheck.ok) {
      return res.status(authCheck.errorStatus).json({ success: false, message: authCheck.errorMessage });
    }

    const { ctx, recoveryRequest } = authCheck;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const resetExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-minute token validity
    const reviewNotes =
      typeof req.body.notes === 'string' && req.body.notes.trim()
        ? req.body.notes.trim().slice(0, 500)
        : 'Approved by superior';

    // Atomic conditional claim + single-use reset token issuance
    const txResult = await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordRecoveryRequest.updateMany({
        where: {
          id: recoveryRequest.id,
          status: { in: PENDING_STATUSES },
        },
        data: {
          status: 'approved',
          approverUserId: ctx.callerId,
          reviewedAt: new Date(),
          reviewNotes,
          resetTokenHash: tokenHash,
        },
      });

      if (claimed.count !== 1) {
        return { conflict: true } as const;
      }

      // Invalidate prior reset tokens for target user
      await tx.passwordResetToken.updateMany({
        where: { userId: recoveryRequest.targetUserId, isUsed: false },
        data: { isUsed: true, consumedAt: new Date() },
      });

      // Issue single-use PasswordResetToken bound to target user
      await tx.passwordResetToken.create({
        data: {
          userId: recoveryRequest.targetUserId,
          tokenHash,
          expiresAt: resetExpiresAt,
          isUsed: false,
        },
      });

      return { conflict: false } as const;
    });

    if (txResult.conflict) {
      return res.status(409).json({
        success: false,
        message: 'Recovery request has already been processed.',
      });
    }

    // Record in audit log (never create public role-broadcast notices for private resets)
    await logAuditActivity(
      'PASSWORD_RESET_APPROVED',
      `Password recovery request approved for ${recoveryRequest.targetUser?.name || recoveryRequest.campusId} (${recoveryRequest.campusId}) by approver ${ctx.callerName}`,
      'success',
    );

    const frontendBaseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const resetUrl = `${frontendBaseUrl}/reset-password?token=${rawToken}`;
    const emailConfigured = isEmailConfigured();
    let emailSent = false;

    if (emailConfigured) {
      try {
        const mailResult = await sendPasswordResetEmail({
          toEmail: recoveryRequest.email,
          campusId: recoveryRequest.campusId,
          name: recoveryRequest.targetUser?.name,
          resetUrl,
        });

        if (mailResult && mailResult.success) {
          emailSent = true;
          await prisma.passwordRecoveryRequest.update({
            where: { id: recoveryRequest.id },
            data: { status: 'reset_link_sent' },
          });
        }
      } catch (mailError: any) {
        console.warn(`[AuthController] Outbound email failed: ${mailError.message}`);
      }
    }

    return res.json({
      success: true,
      message: 'Password recovery request has been approved successfully.',
      status: emailSent ? 'reset_link_sent' : 'approved',
      emailSent,
      resetLink: emailConfigured ? undefined : (process.env.NODE_ENV !== 'production' ? resetUrl : undefined),
    });
  } catch (error: any) {
    console.error(`[AuthController] approveRecoveryRequest error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error approving recovery request.' });
  }
};

/**
 * Rejects a pending password recovery request with an optional reason.
 * Records rejection in audit log without leaking private decisions into global notices.
 */
export const rejectRecoveryRequest = async (req: AuthRequest, res: Response) => {
  try {
    const authCheck = await loadAndAuthorizePendingRecoveryRequest(
      req.user?.id,
      req.params.id,
      'reject',
    );
    if (!authCheck.ok) {
      return res.status(authCheck.errorStatus).json({ success: false, message: authCheck.errorMessage });
    }

    const { ctx, recoveryRequest } = authCheck;
    const rejectionReason =
      typeof req.body.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 500)
        : 'Rejected by institutional superior';

    const claimed = await prisma.passwordRecoveryRequest.updateMany({
      where: {
        id: recoveryRequest.id,
        status: { in: PENDING_STATUSES },
      },
      data: {
        status: 'rejected',
        approverUserId: ctx.callerId,
        reviewedAt: new Date(),
        reviewNotes: rejectionReason,
      },
    });

    if (claimed.count !== 1) {
      return res.status(409).json({
        success: false,
        message: 'Recovery request has already been processed.',
      });
    }

    // Record in audit log (never broadcast private rejection decisions via public notices)
    await logAuditActivity(
      'PASSWORD_RESET_REJECTED',
      `Password recovery request rejected for ${recoveryRequest.targetUser?.name || recoveryRequest.campusId} (${recoveryRequest.campusId}) by approver ${ctx.callerName}. Reason: ${rejectionReason}`,
      'warning',
    );

    return res.json({
      success: true,
      message: 'Password recovery request has been rejected.',
    });
  } catch (error: any) {
    console.error(`[AuthController] rejectRecoveryRequest error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error rejecting recovery request.' });
  }
};

/**
 * Validates a recovery token without consuming it.
 */
export const verifyResetToken = async (req: Request, res: Response) => {
  try {
    const rawToken = (req.body.token || (req.query.token as string) || '').trim();

    if (!rawToken || typeof rawToken !== 'string' || !RESET_TOKEN_HEX_REGEX.test(rawToken)) {
      return res.status(400).json({
        valid: false,
        message: 'Invalid password reset token format.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetToken || resetToken.isUsed || resetToken.consumedAt !== null) {
      return res.status(400).json({
        valid: false,
        message: 'This password reset link has already been used or is invalid. Please request a new link.',
      });
    }

    if (resetToken.expiresAt < new Date()) {
      return res.status(400).json({
        valid: false,
        message: 'This password reset link has expired. Please request a new link.',
      });
    }

    const recoveryRequest = await prisma.passwordRecoveryRequest.findUnique({
      where: { resetTokenHash: tokenHash },
    });

    if (recoveryRequest && !['approved', 'reset_link_sent'].includes(recoveryRequest.status)) {
      return res.status(400).json({
        valid: false,
        message: 'This recovery request is no longer active or was rejected by your institutional superior.',
      });
    }

    return res.json({ valid: true, message: 'Token is valid.' });
  } catch (error: any) {
    console.error(`[AuthController] Verify reset token error: ${error.message}`);
    return res.status(500).json({ valid: false, message: 'Server error during token verification.' });
  }
};

/**
 * Atomically consumes the recovery token, synchronizes credentials across legacy and canonical stores,
 * and revokes all active sessions inside a single database transaction.
 */
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;
    const rawToken = typeof token === 'string' ? token.trim() : '';

    if (!RESET_TOKEN_HEX_REGEX.test(rawToken)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or missing password reset token.',
      });
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const hashedPassword = await bcrypt.hash(password, 10);

    // Single atomic transaction: token consumption + recovery completion + password sync + session revocation
    const result = await prisma.$transaction(async (tx) => {
      const resetToken = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });

      if (!resetToken || resetToken.isUsed || resetToken.consumedAt !== null) {
        return {
          error: 'This password reset link has already been used or is invalid. Please request a new link.',
        };
      }

      if (resetToken.expiresAt < new Date()) {
        return { error: 'This password reset link has expired. Please request a new link.' };
      }

      const recoveryRequest = await tx.passwordRecoveryRequest.findUnique({
        where: { resetTokenHash: tokenHash },
      });
      if (recoveryRequest && !['approved', 'reset_link_sent'].includes(recoveryRequest.status)) {
        return { error: 'This recovery request is no longer active.' };
      }

      const claim = await tx.passwordResetToken.updateMany({
        where: {
          id: resetToken.id,
          isUsed: false,
          consumedAt: null,
        },
        data: {
          isUsed: true,
          consumedAt: new Date(),
        },
      });

      if (claim.count !== 1) {
        return {
          error: 'This password reset link has already been used or is invalid. Please request a new link.',
        };
      }

      await tx.passwordRecoveryRequest.updateMany({
        where: { resetTokenHash: tokenHash },
        data: { status: 'completed' },
      });

      await updatePasswordSynchronized(
        resetToken.userId,
        password,
        tx,
        'password_reset',
        hashedPassword,
      );

      return { success: true, userId: resetToken.userId };
    });

    if ('error' in result) {
      return res.status(400).json({ success: false, message: result.error });
    }

    await logAuditActivity(
      'PASSWORD_RESET_COMPLETED',
      `Password reset completed successfully for user ${result.userId}`,
      'success',
    );

    return res.json({
      success: true,
      message: 'Password has been successfully reset. You can now log in with your new credentials.',
    });
  } catch (error: any) {
    console.error(`[AuthController] Reset password error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error during password reset.' });
  }
};

/**
 * Updates authenticated user's profile information while preserving full profile relations.
 */
export const updateUserProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Not authenticated' });

    const { phone, name } = req.body;
    const updateData: { phone?: string | null; name?: string } = {};

    if (phone !== undefined) {
      if (phone === null || phone === '') {
        updateData.phone = null;
      } else if (typeof phone === 'string') {
        const trimmedPhone = phone.trim();
        if (trimmedPhone && !/^\+?[\d\s-]{7,20}$/.test(trimmedPhone)) {
          return res.status(400).json({ success: false, message: 'Invalid phone number format.' });
        }
        updateData.phone = trimmedPhone || null;
      } else {
        return res.status(400).json({ success: false, message: 'Invalid phone number format.' });
      }
    }

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      updateData.name = name.trim();
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: PROFILE_USER_SELECT,
    });

    const activeRoles = await getUserActiveRoles(userId);
    const primaryRole = activeRoles.includes(updatedUser.role)
      ? updatedUser.role
      : activeRoles[0] || updatedUser.role;

    return res.json({
      success: true,
      user: {
        ...updatedUser,
        role: primaryRole,
        roles: activeRoles,
      },
    });
  } catch (error: any) {
    console.error(`[AuthController] updateUserProfile error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error updating profile.' });
  }
};
