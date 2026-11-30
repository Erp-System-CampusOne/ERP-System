import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Department, Faculty, FeeQuota, Prisma, Role, Student, User } from '@prisma/client';
import prisma from '../config/db';
import { generateUniqueCampusId } from '../utils/campusIdGenerator';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ProvisioningError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ProvisioningError';
    this.statusCode = statusCode;
  }
}

/**
 * Generates a cryptographically random temporary password suitable for new user provisioning.
 */
export function generateTemporaryPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  while (chars.length < Math.max(length, 12)) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export async function resolveDepartmentId(
  tx: Prisma.TransactionClient,
  departmentIdOrName?: string | null,
  fallbackUserId?: string | null
): Promise<string | null> {
  const raw = typeof departmentIdOrName === 'string' ? departmentIdOrName.trim() : '';

  if (raw) {
    if (UUID_REGEX.test(raw)) {
      const dept = await tx.department.findUnique({ where: { id: raw }, select: { id: true } });
      return dept?.id ?? null;
    }
    const deptByName = await tx.department.findFirst({
      where: { name: { equals: raw, mode: 'insensitive' } },
      select: { id: true },
    });
    return deptByName?.id ?? null;
  }

  if (fallbackUserId) {
    const callerFaculty = await tx.faculty.findFirst({
      where: { userId: fallbackUserId },
      select: { departmentId: true },
    });
    if (callerFaculty?.departmentId) {
      return callerFaculty.departmentId;
    }
  }

  const firstDept = await tx.department.findFirst({ select: { id: true } });
  return firstDept?.id ?? null;
}

async function generateUniqueRollNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 25; i++) {
    const candidate = `STU${year}${crypto.randomInt(1000, 10000)}`;
    const existing = await tx.student.findUnique({
      where: { rollNumber: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `STU${year}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

async function generateUniqueEmployeeCode(
  tx: Prisma.TransactionClient,
  prefix = 'FAC'
): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 25; i++) {
    const candidate = prefix.endsWith('-')
      ? `${prefix}${crypto.randomInt(100, 1000)}`
      : `${prefix}${year}${crypto.randomInt(1000, 10000)}`;
    const existing = await tx.faculty.findUnique({
      where: { employeeCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `${prefix}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface ProvisionUserInput {
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  departmentId?: string | null;
  department?: string | null;
  fallbackUserId?: string | null;
  rollNumber?: string | null;
  degree?: string | null;
  feeQuota?: FeeQuota | string | null;
  semester?: number | string | null;
  batch?: string | null;
  section?: string | null;
  employeeCode?: string | null;
  designation?: string | null;
  qualification?: string | null;
}

export interface ProvisionUserResult {
  user: User;
  studentProfile: (Student & { department: Department }) | null;
  facultyProfile: (Faculty & { department: Department }) | null;
  credentials: {
    id: string;
    campusId: string;
    password: string;
  };
}

/**
 * Atomically provisions a user account with canonical credentials, RBAC role assignment,
 * and role-specific student, faculty, or institution HOD records.
 */
export async function provisionUserAccount(input: ProvisionUserInput): Promise<ProvisionUserResult> {
  const plainPassword = generateTemporaryPassword(14);
  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const deptInput = input.departmentId ?? input.department ?? null;

  return prisma.$transaction(async (tx) => {
    const campusId = await generateUniqueCampusId(tx);

    const user = await tx.user.create({
      data: {
        campusId,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        password: passwordHash,
        role: input.role,
      },
    });

    await tx.userCredential.create({
      data: {
        userId: user.id,
        credentialType: 'password',
        passwordHash,
        algorithm: 'bcrypt',
        requiresChange: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const canonicalRole = await tx.appRole.findUnique({ where: { code: input.role } });
    if (canonicalRole) {
      await tx.userRoleAssignment.create({
        data: {
          userId: user.id,
          roleId: canonicalRole.id,
          isActive: true,
          validFrom: new Date(),
        },
      });
    }

    let studentProfile: (Student & { department: Department }) | null = null;
    let facultyProfile: (Faculty & { department: Department }) | null = null;

    if (input.role === 'hod') {
      const inst = await tx.institution.findFirst();
      if (inst) {
        await tx.institutionHodAssignment.create({
          data: {
            institutionId: inst.id,
            userId: user.id,
            isActive: true,
            appointedAt: new Date(),
          },
        });
      }

      const homeDeptId = await resolveDepartmentId(tx, deptInput, input.fallbackUserId);
      if (homeDeptId) {
        const empCode = input.employeeCode?.trim() || (await generateUniqueEmployeeCode(tx, 'HOD-INST-'));
        facultyProfile = await tx.faculty.create({
          data: {
            userId: user.id,
            departmentId: homeDeptId,
            employeeCode: empCode,
            designation: input.designation || 'Institution Head of Department',
            qualification: input.qualification || 'Ph.D.',
          },
          include: { department: true },
        });
      }

      // Institution HOD is global, not tied exclusively to one department row
      await tx.department.updateMany({
        data: { headOfDepartmentId: null },
      });
    } else if (input.role === 'faculty') {
      const deptId = await resolveDepartmentId(tx, deptInput, input.fallbackUserId);
      if (deptId) {
        const empCode = input.employeeCode?.trim() || (await generateUniqueEmployeeCode(tx, 'FAC'));
        facultyProfile = await tx.faculty.create({
          data: {
            userId: user.id,
            departmentId: deptId,
            employeeCode: empCode,
            designation: input.designation || 'Assistant Professor',
            qualification: input.qualification || 'M.Tech / Ph.D.',
          },
          include: { department: true },
        });
      } else if (deptInput) {
        throw new ProvisioningError('Invalid or unknown department specified', 400);
      }
    } else if (input.role === 'student') {
      const deptId = await resolveDepartmentId(tx, deptInput, input.fallbackUserId);
      if (!deptId) {
        throw new ProvisioningError('A valid department is required to create a student profile', 400);
      }

      const finalRollNumber = input.rollNumber?.trim() || (await generateUniqueRollNumber(tx));
      const validFeeQuotas = Object.values(FeeQuota) as string[];
      const resolvedFeeQuota =
        input.feeQuota && validFeeQuotas.includes(String(input.feeQuota))
          ? (input.feeQuota as FeeQuota)
          : undefined;
      const currentYear = new Date().getFullYear();

      studentProfile = await tx.student.create({
        data: {
          userId: user.id,
          departmentId: deptId,
          rollNumber: finalRollNumber,
          degree: input.degree ?? undefined,
          feeQuota: resolvedFeeQuota,
          semester: input.semester ? Number(input.semester) : 1,
          batch: input.batch || `${currentYear}-${currentYear + 4}`,
          section: input.section ?? undefined,
        },
        include: { department: true },
      });
    }

    return {
      user,
      studentProfile,
      facultyProfile,
      credentials: {
        id: campusId,
        campusId,
        password: plainPassword,
      },
    };
  });
}
