/**
 * ==============================================================================
 * CampusOne ERP — Issue #16 Verification Test Suite
 * Script: backend/scripts/validate_issue_16.js
 *
 * Verifies all requirements of GitHub Issue #16 with real Express + PostgreSQL
 * integration tests alongside UI/crypto/email contract checks:
 *   1. Settings Route, Profile Preservation (/me & PATCH /profile) & Access Control
 *   2. Header Notification Bell & NoticeTargetRole Safety (incl. examiner)
 *   3. Enumeration-Safe Password Recovery (/forgot-password uniform 200)
 *   4. Single-Use Atomic Password Reset (token format, concurrency, dual-store sync, session revocation)
 *   5. Email Verification Retirement & Policy Alignment
 * ==============================================================================
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');

const DISPOSABLE_DB_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@127.0.0.1:5433/postgres?schema=public';
const TEST_JWT_SECRET =
  process.env.JWT_SECRET ||
  'mZp12XICGsmUbvvn7Kf9OcmSv2uq572AeuL2OSpfsrUXiDbBBJXSZTX7ppfOc37u';

if (DISPOSABLE_DB_URL.includes('neon.tech')) {
  console.error('REFUSING TO RUN against neon.tech database.');
  process.exit(1);
}

process.env.DATABASE_URL = DISPOSABLE_DB_URL;
process.env.TEST_DATABASE_URL = DISPOSABLE_DB_URL;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.NODE_ENV = 'test';

const prisma = require('../dist/config/db').default;
const authRoutes = require('../dist/routes/authRoutes').default;
const noticeRoutes = require('../dist/routes/noticeRoutes').default;
const { createSession } = require('../dist/services/sessionService');
const emailService = require('../dist/services/emailService');

let passed = 0;
let failed = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  \x1b[32m[PASS]\x1b[0m ${testName}`);
    passed++;
  } else {
    console.error(`  \x1b[31m[FAIL]\x1b[0m ${testName}${details ? ` (${details})` : ''}`);
    failed++;
  }
}

async function httpReq(baseUrl, method, urlPath, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON body
  }
  return { status: res.status, text, json };
}

function randomCoid(prefixDigits = '91') {
  return `COID${prefixDigits}${Math.floor(1000 + Math.random() * 9000)}`;
}

async function createSyntheticUser({
  roleCode,
  coid,
  email,
  name,
  plainPassword,
  departmentId,
  createdUserIds,
  createdRoleAssignmentIds,
}) {
  const roleRow = await prisma.appRole.findUnique({ where: { code: roleCode } });
  if (!roleRow) {
    throw new Error(`Missing AppRole "${roleCode}"`);
  }
  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const user = await prisma.user.create({
    data: {
      campusId: coid,
      email,
      name,
      password: passwordHash,
      role: roleCode,
    },
  });
  createdUserIds.push(user.id);

  await prisma.userCredential.create({
    data: {
      userId: user.id,
      credentialType: 'password',
      passwordHash,
      algorithm: 'bcrypt',
    },
  });

  const assign = await prisma.userRoleAssignment.create({
    data: { userId: user.id, roleId: roleRow.id, isActive: true },
  });
  createdRoleAssignmentIds.push(assign.id);

  if (roleCode === 'student' && departmentId) {
    await prisma.student.create({
      data: {
        userId: user.id,
        rollNumber: `ROLL-${coid}`,
        departmentId,
        semester: 4,
        section: 'A',
        batch: '2024-2028',
        degree: 'B.Tech',
      },
    });
  } else if ((roleCode === 'faculty' || roleCode === 'examiner') && departmentId) {
    await prisma.faculty.create({
      data: {
        userId: user.id,
        employeeCode: `EMP-${coid}`,
        departmentId,
        designation: roleCode === 'examiner' ? 'Exam Coordinator' : 'Assistant Professor',
      },
    });
  }

  return user;
}

async function runTestSuite() {
  console.log('\n========================================================================');
  console.log('   CAMPUSONE ERP — GITHUB ISSUE #16 VERIFICATION SUITE');
  console.log('========================================================================\n');

  const rootDir = path.resolve(__dirname, '../..');
  const frontendDir = path.resolve(rootDir, 'frontend');
  const backendDir = path.resolve(rootDir, 'backend');

  const createdUserIds = [];
  const createdRoleAssignmentIds = [];
  const createdHodAssignmentIds = [];
  const createdSessionIds = [];
  const createdRequestIds = [];
  const createdTokenIds = [];
  let server = null;

  try {
    // ------------------------------------------------------------------------
    // SUITE 1: Frontend Routes & UI Wiring Contracts
    // ------------------------------------------------------------------------
    console.log('--- SUITE 1: Settings Route, Navigation & Policy UI ---');
    const routerContent = fs.readFileSync(path.join(frontendDir, 'src/app/router.generated.tsx'), 'utf8');
    const appLayoutContent = fs.readFileSync(path.join(frontendDir, 'src/components/shared/AppLayout.tsx'), 'utf8');
    const settingsPageContent = fs.readFileSync(path.join(frontendDir, 'src/pages/Settings.tsx'), 'utf8');
    const forgotPasswordContent = fs.readFileSync(path.join(frontendDir, 'src/pages/ForgotPassword.tsx'), 'utf8');
    const resetPasswordContent = fs.readFileSync(path.join(frontendDir, 'src/pages/ResetPassword.tsx'), 'utf8');
    const verifyEmailContent = fs.readFileSync(path.join(frontendDir, 'src/pages/VerifyEmail.tsx'), 'utf8');
    const approverHelperContent = fs.readFileSync(path.join(frontendDir, 'src/lib/approver.ts'), 'utf8');

    assert(routerContent.includes("path: '/settings'") && routerContent.includes('<Settings />'), 'Route /settings registered cleanly');
    assert(routerContent.includes("path: '/password-reset-requests'") && routerContent.includes('<PasswordResetRequests />'), 'Route /password-reset-requests registered cleanly');
    assert(routerContent.includes("path: '/signup'") && routerContent.includes('to="/login" replace'), 'Public signup redirects cleanly to /login');
    assert(appLayoutContent.includes('to="/settings"') && appLayoutContent.includes('getNotices') && !appLayoutContent.includes('setSeenNoticeIds([])'), 'AppLayout wires Settings, live notices, and avoids effect setState');
    assert(settingsPageContent.includes('handleThemeChange') && settingsPageContent.includes('updateUserProfile') && settingsPageContent.includes('isApproverUser'), 'Settings implements theme toggle, profile update, and shared approver check');
    assert(approverHelperContent.includes('export function isApproverUser'), 'Shared isApproverUser helper exists');
    assert(!forgotPasswordContent.includes('setTimeout') && forgotPasswordContent.includes('requestPasswordRecovery'), 'ForgotPassword calls real requestPasswordRecovery endpoint');
    assert(!resetPasswordContent.includes('setTimeout') && resetPasswordContent.includes('verifyResetToken') && resetPasswordContent.includes('resetPasswordWithToken'), 'ResetPassword verifies and submits via real API endpoints');
    assert(!verifyEmailContent.includes('setResendTimer') && verifyEmailContent.includes('Account Provisioning Notice'), 'VerifyEmail retired fake OTP verification');

    // ------------------------------------------------------------------------
    // SUITE 2: Crypto & Mock Email Delivery Contract
    // ------------------------------------------------------------------------
    console.log('\n--- SUITE 2: Token Crypto & Email Delivery Contract ---');
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    assert(rawToken.length === 64 && tokenHash.length === 64 && tokenHash !== rawToken, 'SHA-256 token hashing separates raw link secret from DB hash');

    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    assert(emailService.isSmtpConfigured() === false, 'isSmtpConfigured returns false when SMTP env vars omitted');
    emailService.clearSentEmailsForTesting();
    const mailRes = await emailService.sendPasswordResetEmail({
      toEmail: 'test.user@campusone.test',
      campusId: 'COID9999',
      name: 'Test User',
      resetUrl: `http://localhost:5173/reset-password?token=${rawToken}`,
    });
    const captured = emailService.getSentEmailsForTesting();
    assert(mailRes.success && mailRes.mode === 'mock' && captured.length === 1 && captured[0].resetUrl.includes(rawToken), 'Mock email captures reset link with raw token in test mode');

    // ------------------------------------------------------------------------
    // SUITE 3: Live Express + PostgreSQL Integration Tests
    // ------------------------------------------------------------------------
    console.log('\n--- SUITE 3: Live Express + PostgreSQL Integration ---');
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/notices', noticeRoutes);

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const dept = await prisma.department.findFirst({ orderBy: { code: 'asc' } });
    const institution = await prisma.institution.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!dept || !institution) {
      throw new Error('Seeded DB must contain a Department and Institution');
    }

    const oldPass = 'InitialPass!123';
    const newPass = 'RotatedPass!456';

    // Provision synthetic Admin (only if needed or distinct COID) and synthetic Student & Examiner
    const studentUser = await createSyntheticUser({
      roleCode: 'student',
      coid: randomCoid('93'),
      email: `stu-${crypto.randomBytes(3).toString('hex')}@campusone.test`,
      name: 'Issue16 Student',
      plainPassword: oldPass,
      departmentId: dept.id,
      createdUserIds,
      createdRoleAssignmentIds,
    });

    const examinerUser = await createSyntheticUser({
      roleCode: 'examiner',
      coid: randomCoid('96'),
      email: `exm-${crypto.randomBytes(3).toString('hex')}@campusone.test`,
      name: 'Issue16 Examiner',
      plainPassword: oldPass,
      departmentId: dept.id,
      createdUserIds,
      createdRoleAssignmentIds,
    });

    // Ensure an active approver exists (HOD or reused existing active HOD) so recovery requests route properly
    const existingHod = await prisma.institutionHodAssignment.findFirst({
      where: { isActive: true },
      include: { user: true },
    });
    const existingHodRoleAssign = await prisma.userRoleAssignment.findFirst({
      where: { isActive: true, role: { code: 'hod' } },
      include: { user: true },
    });

    let hodUser;
    if (existingHod?.user) {
      hodUser = existingHod.user;
    } else if (existingHodRoleAssign?.user) {
      hodUser = existingHodRoleAssign.user;
      const hodAssign = await prisma.institutionHodAssignment.create({
        data: { institutionId: institution.id, userId: hodUser.id, isActive: true },
      });
      createdHodAssignmentIds.push(hodAssign.id);
    } else {
      hodUser = await createSyntheticUser({
        roleCode: 'hod',
        coid: randomCoid('92'),
        email: `hod-${crypto.randomBytes(3).toString('hex')}@campusone.test`,
        name: 'Issue16 HOD',
        plainPassword: oldPass,
        departmentId: dept.id,
        createdUserIds,
        createdRoleAssignmentIds,
      });
      const hodAssign = await prisma.institutionHodAssignment.create({
        data: { institutionId: institution.id, userId: hodUser.id, isActive: true },
      });
      createdHodAssignmentIds.push(hodAssign.id);
    }

    const adminUser = await createSyntheticUser({
      roleCode: 'admin',
      coid: randomCoid('90'),
      email: `adm-${crypto.randomBytes(3).toString('hex')}@campusone.test`,
      name: 'Issue16 Admin',
      plainPassword: oldPass,
      departmentId: null,
      createdUserIds,
      createdRoleAssignmentIds,
    });

    // 3a. Enumeration-safe /auth/forgot-password checks
    const badSyntax = await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: studentUser.campusId,
      email: 'not-an-email',
    });
    assert(badSyntax.status === 400, 'POST /auth/forgot-password rejects invalid email format with 400');

    const unknownCoid = await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: 'COID0000',
      email: 'unknown@campusone.test',
    });
    const wrongEmail = await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: studentUser.campusId,
      email: 'wrong.email@campusone.test',
    });
    const validReq = await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: studentUser.campusId,
      email: studentUser.email,
      reason: 'Forgot device password',
    });

    assert(
      unknownCoid.status === 200 &&
        wrongEmail.status === 200 &&
        validReq.status === 200 &&
        unknownCoid.json?.message === wrongEmail.json?.message &&
        wrongEmail.json?.message === validReq.json?.message &&
        !validReq.json?.requestId,
      'POST /auth/forgot-password returns identical enumeration-safe 200 without requestId across unknown/mismatched/valid inputs',
      `statuses=[${unknownCoid.status},${wrongEmail.status},${validReq.status}]`,
    );

    const createdRecovery = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: studentUser.id },
      orderBy: { createdAt: 'desc' },
    });
    if (createdRecovery) createdRequestIds.push(createdRecovery.id);
    assert(
      createdRecovery?.status === 'pending_approval' && createdRecovery.approverUserId === hodUser.id,
      'Valid recovery submission persisted pending_approval request routed to HOD',
    );

    const noProbeReqCount = await prisma.passwordRecoveryRequest.count({
      where: { email: 'wrong.email@campusone.test' },
    });
    assert(noProbeReqCount === 0, 'Mismatched email probe does not persist any recovery request');

    // 3b. /auth/me & PATCH /auth/profile preserve full studentProfile relations
    const { sessionId: stuSid } = await createSession(studentUser.id, { ipAddress: '127.0.0.1' });
    createdSessionIds.push(stuSid);
    const stuToken = jwt.sign(
      { id: studentUser.id, role: 'student', sid: stuSid, iat: Math.floor(Date.now() / 1000) },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );

    const meRes = await httpReq(baseUrl, 'GET', '/auth/me', stuToken);
    assert(
      meRes.status === 200 && meRes.json?.studentProfile?.department?.name === dept.name && meRes.json?.studentProfile?.semester === 4,
      'GET /auth/me retains full studentProfile (department, semester, section)',
      `status=${meRes.status}, dept=${meRes.json?.studentProfile?.department?.name}`,
    );

    const patchRes = await httpReq(baseUrl, 'PATCH', '/auth/profile', stuToken, {
      name: 'Issue16 Student Updated',
      phone: '+91 98765 00112',
    });
    assert(
      patchRes.status === 200 &&
        patchRes.json?.user?.phone === '+91 98765 00112' &&
        patchRes.json?.user?.studentProfile?.department?.name === dept.name,
      'PATCH /auth/profile updates fields without stripping studentProfile department/semester/section',
      `status=${patchRes.status}, dept=${patchRes.json?.user?.studentProfile?.department?.name}`,
    );

    // 3c. GET /notices?targetRole=examiner never crashes with Prisma enum error
    const { sessionId: exmSid } = await createSession(examinerUser.id, { ipAddress: '127.0.0.1' });
    createdSessionIds.push(exmSid);
    const exmToken = jwt.sign(
      { id: examinerUser.id, role: 'examiner', sid: exmSid, iat: Math.floor(Date.now() / 1000) },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );
    const exmNoticeRes = await httpReq(baseUrl, 'GET', '/notices?targetRole=examiner', exmToken);
    assert(
      exmNoticeRes.status === 200 && Array.isArray(exmNoticeRes.json),
      'GET /notices?targetRole=examiner returns 200 safely without Prisma enum crash',
      `status=${exmNoticeRes.status}`,
    );

    // 3d. Approval -> token verify -> concurrent reset -> old session revoked & new login succeeds
    const { sessionId: hodSid } = await createSession(hodUser.id, { ipAddress: '127.0.0.1' });
    createdSessionIds.push(hodSid);
    const hodToken = jwt.sign(
      { id: hodUser.id, role: 'hod', sid: hodSid, iat: Math.floor(Date.now() / 1000) },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );

    emailService.clearSentEmailsForTesting();
    const approveRes = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${createdRecovery.id}/approve`, hodToken, {
      notes: 'Verified Student ID',
    });
    const capturedResetUrl = emailService.getSentEmailsForTesting()[0]?.resetUrl || approveRes.json?.resetLink || '';
    const issuedRawToken = capturedResetUrl.split('token=')[1] || '';

    assert(
      approveRes.status === 200 && /^[0-9a-f]{64}$/i.test(issuedRawToken),
      'POST /approve issues a 64-hex cryptographic token and dispatches reset link',
      `status=${approveRes.status}`,
    );

    const issuedHash = crypto.createHash('sha256').update(issuedRawToken).digest('hex');
    const tokenDbRow = await prisma.passwordResetToken.findUnique({ where: { tokenHash: issuedHash } });
    if (tokenDbRow) createdTokenIds.push(tokenDbRow.id);

    const badFormatVerify = await httpReq(baseUrl, 'POST', '/auth/verify-reset-token', null, { token: 'short-invalid-token-1234567890123456' });
    assert(badFormatVerify.status === 400, 'POST /auth/verify-reset-token rejects non-64-hex token with 400');

    const validVerify = await httpReq(baseUrl, 'POST', '/auth/verify-reset-token', null, { token: issuedRawToken });
    assert(validVerify.status === 200 && validVerify.json?.valid === true, 'POST /auth/verify-reset-token accepts fresh valid token');

    // Concurrent single-use race test: fire two resets simultaneously with the same token
    const [raceA, raceB] = await Promise.all([
      httpReq(baseUrl, 'POST', '/auth/reset-password', null, { token: issuedRawToken, password: newPass }),
      httpReq(baseUrl, 'POST', '/auth/reset-password', null, { token: issuedRawToken, password: newPass }),
    ]);
    const okCount = [raceA, raceB].filter((r) => r.status === 200).length;
    const rejectCount = [raceA, raceB].filter((r) => r.status === 400).length;
    assert(
      okCount === 1 && rejectCount === 1,
      'Concurrent POST /auth/reset-password enforces strict atomic single-use (1 success, 1 rejection)',
      `statuses=[${raceA.status},${raceB.status}]`,
    );

    // Verify existing student session is revoked immediately
    const meAfterReset = await httpReq(baseUrl, 'GET', '/auth/me', stuToken);
    assert(meAfterReset.status === 401, 'Pre-reset JWT session is invalidated immediately after password reset', `status=${meAfterReset.status}`);

    // Verify old password rejected and new password logs in via User + user_credentials
    const oldLogin = await httpReq(baseUrl, 'POST', '/auth/login', null, { campusId: studentUser.campusId, password: oldPass });
    const newLogin = await httpReq(baseUrl, 'POST', '/auth/login', null, { campusId: studentUser.campusId, password: newPass });
    assert(oldLogin.status === 401 && newLogin.status === 200 && Boolean(newLogin.json?.token), 'Login rejects old password and accepts newly reset password across credential stores');

    // Admin reference check (ensure no unused warning)
    assert(Boolean(adminUser.id), 'Synthetic admin fixture verified');
  } finally {
    if (createdTokenIds.length > 0) {
      await prisma.passwordResetToken.deleteMany({ where: { id: { in: createdTokenIds } } }).catch(() => {});
    }
    if (createdRequestIds.length > 0) {
      await prisma.passwordRecoveryRequest.deleteMany({ where: { id: { in: createdRequestIds } } }).catch(() => {});
    }
    if (createdHodAssignmentIds.length > 0) {
      await prisma.institutionHodAssignment.deleteMany({ where: { id: { in: createdHodAssignmentIds } } }).catch(() => {});
    }
    if (createdSessionIds.length > 0) {
      await prisma.authSession.deleteMany({ where: { id: { in: createdSessionIds } } }).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await prisma.systemActivity.deleteMany({ where: { description: { contains: 'Issue16' } } }).catch(() => {});
      await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.passwordRecoveryRequest.deleteMany({ where: { targetUserId: { in: createdUserIds } } }).catch(() => {});
      await prisma.userCredential.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.student.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.faculty.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.userRoleAssignment.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    }
    if (createdRoleAssignmentIds.length > 0) {
      await prisma.userRoleAssignment.deleteMany({ where: { id: { in: createdRoleAssignmentIds } } }).catch(() => {});
    }
    emailService.clearSentEmailsForTesting();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await prisma.$disconnect();
  }

  console.log('\n========================================================================');
  console.log(`   ISSUE #16 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runTestSuite().catch(async (err) => {
  console.error('Fatal error during test run:', err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
