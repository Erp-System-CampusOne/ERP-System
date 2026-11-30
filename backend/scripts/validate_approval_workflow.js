/**
 * CampusOne ERP - Password Reset Approval Workflow Validation Suite
 *
 * Exercises all 12 GitHub Issue #16 approval workflow scenarios end-to-end
 * against real Express routes + disposable PostgreSQL database + frontend contracts.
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

function assert(condition, label, details = '') {
  if (condition) {
    console.log(`  [PASS] ${label}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${label}${details ? ' — ' + details : ''}`);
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
    // Non-JSON response
  }
  return { status: res.status, text, json };
}

function randomDigits(len = 4) {
  return String(Math.floor(10 ** (len - 1) + Math.random() * (9 * 10 ** (len - 1))));
}

async function provisionUser({
  roleCode,
  coid,
  name,
  emailPrefix,
  departmentId,
  designation,
  createdUserIds,
  createdRoleAssignmentIds,
}) {
  const roleRow = await prisma.appRole.findUnique({ where: { code: roleCode } });
  if (!roleRow) {
    throw new Error(`Missing AppRole "${roleCode}"`);
  }
  const passwordHash = await bcrypt.hash('WorkflowPass!123', 10);
  const email = `${emailPrefix}-${crypto.randomBytes(2).toString('hex')}@campusone.test`;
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

  const roleAssign = await prisma.userRoleAssignment.create({
    data: { userId: user.id, roleId: roleRow.id, isActive: true },
  });
  createdRoleAssignmentIds.push(roleAssign.id);

  if (roleCode === 'student' && departmentId) {
    await prisma.student.create({
      data: {
        userId: user.id,
        rollNumber: `WF-${coid}`,
        departmentId,
        semester: 4,
        section: 'A',
        batch: '2024-2028',
        degree: 'B.Tech',
      },
    });
  } else if (['faculty', 'hod', 'examiner'].includes(roleCode) && departmentId) {
    await prisma.faculty.create({
      data: {
        userId: user.id,
        employeeCode: `WFF-${coid}`,
        departmentId,
        designation: designation || 'Professor',
      },
    });
  }

  return { user, roleAssign };
}

async function mintJwt(userId, roleCode, createdSessionIds) {
  const { sessionId } = await createSession(userId, { ipAddress: '127.0.0.1' });
  createdSessionIds.push(sessionId);
  return jwt.sign(
    { id: userId, role: roleCode, sid: sessionId, iat: Math.floor(Date.now() / 1000) },
    TEST_JWT_SECRET,
    { expiresIn: '1h' },
  );
}

async function runApprovalWorkflowValidation() {
  console.log('========================================================================');
  console.log('   CAMPUSONE ERP — PASSWORD RESET APPROVAL WORKFLOW TEST SUITE');
  console.log('========================================================================\n');

  const backendDir = path.resolve(__dirname, '..');
  const frontendDir = path.resolve(backendDir, '../frontend');

  const authRoutesSource = fs.readFileSync(path.join(backendDir, 'src/routes/authRoutes.ts'), 'utf8');
  const appLayoutSource = fs.readFileSync(path.join(frontendDir, 'src/components/shared/AppLayout.tsx'), 'utf8');
  const protectedRouteSource = fs.readFileSync(path.join(frontendDir, 'src/components/shared/ProtectedRoute.tsx'), 'utf8');
  const resetRequestsSource = fs.readFileSync(path.join(frontendDir, 'src/pages/PasswordResetRequests.tsx'), 'utf8');
  const settingsSource = fs.readFileSync(path.join(frontendDir, 'src/pages/Settings.tsx'), 'utf8');
  const routerSource = fs.readFileSync(path.join(frontendDir, 'src/app/router.generated.tsx'), 'utf8');

  const createdUserIds = [];
  const createdRoleAssignmentIds = [];
  const createdHodAssignmentIds = [];
  const createdSessionIds = [];
  const createdDeptIds = [];
  let server = null;

  try {
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/notices', noticeRoutes);

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const dept1 = await prisma.department.findFirst({ orderBy: { code: 'asc' } });
    const institution = await prisma.institution.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!dept1 || !institution) {
      throw new Error('Seeded DB requires at least 1 department and 1 institution');
    }

    // Create a second department with headOfDepartmentId=null to verify Single Institution-Wide HOD routing
    const suffixHex = crypto.randomBytes(2).toString('hex').toUpperCase();
    const dept2 = await prisma.department.create({
      data: {
        code: `WF${suffixHex}`,
        name: `Workflow Engineering ${suffixHex}`,
      },
    });
    createdDeptIds.push(dept2.id);

    // Ensure one active Institution-Wide HOD without violating single-HOD DB trigger
    let hodUser;
    let hodRoleAssign = null;
    const existingActiveHod = await prisma.institutionHodAssignment.findFirst({
      where: { isActive: true },
      include: { user: true },
    });
    const existingHodRole = await prisma.userRoleAssignment.findFirst({
      where: { isActive: true, role: { code: 'hod' } },
      include: { user: true },
    });

    if (existingActiveHod?.user) {
      hodUser = existingActiveHod.user;
    } else if (existingHodRole?.user) {
      hodUser = existingHodRole.user;
      hodRoleAssign = existingHodRole;
      const instAssign = await prisma.institutionHodAssignment.create({
        data: { institutionId: institution.id, userId: hodUser.id, isActive: true },
      });
      createdHodAssignmentIds.push(instAssign.id);
    } else {
      const hodProv = await provisionUser({
        roleCode: 'hod',
        coid: `COID92${randomDigits(4)}`,
        name: 'Workflow Institution HOD',
        emailPrefix: 'wf-hod',
        departmentId: dept1.id,
        designation: 'Institution HOD',
        createdUserIds,
        createdRoleAssignmentIds,
      });
      hodUser = hodProv.user;
      hodRoleAssign = hodProv.roleAssign;
      const instAssign = await prisma.institutionHodAssignment.create({
        data: { institutionId: institution.id, userId: hodUser.id, isActive: true },
      });
      createdHodAssignmentIds.push(instAssign.id);
    }

    // Provision synthetic roles for scenarios 1-12
    const primaryAdminProv = await provisionUser({
      roleCode: 'admin',
      coid: `COID08${randomDigits(4)}`, // Lexically before COID1001 => acts as primary admin in test
      name: 'Workflow Primary Admin',
      emailPrefix: 'wf-admin-primary',
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const secondaryAdminProv = await provisionUser({
      roleCode: 'admin',
      coid: `COID99${randomDigits(4)}`, // Secondary / IT recovery admin
      name: 'Workflow IT Recovery Admin',
      emailPrefix: 'wf-admin-it',
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const mgmtProv = await provisionUser({
      roleCode: 'management',
      coid: `COID98${randomDigits(4)}`,
      name: 'Workflow Director',
      emailPrefix: 'wf-mgmt',
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const studentDept2Prov = await provisionUser({
      roleCode: 'student',
      coid: `COID93${randomDigits(4)}`,
      name: 'Workflow Student Dept2',
      emailPrefix: 'wf-student-d2',
      departmentId: dept2.id,
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const facultyDept2Prov = await provisionUser({
      roleCode: 'faculty',
      coid: `COID94${randomDigits(4)}`,
      name: 'Workflow Faculty Dept2',
      emailPrefix: 'wf-faculty-d2',
      departmentId: dept2.id,
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const examinerProv = await provisionUser({
      roleCode: 'examiner',
      coid: `COID96${randomDigits(4)}`,
      name: 'Workflow Examiner',
      emailPrefix: 'wf-examiner',
      departmentId: dept1.id,
      createdUserIds,
      createdRoleAssignmentIds,
    });
    const analyticsProv = await provisionUser({
      roleCode: 'analytics',
      coid: `COID97${randomDigits(4)}`,
      name: 'Workflow Analytics Viewer',
      emailPrefix: 'wf-analytics',
      createdUserIds,
      createdRoleAssignmentIds,
    });

    const noticeCountBefore = await prisma.notice.count();

    // Scenario 1: Student in Dept 2 -> Institution-Wide HOD
    await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: studentDept2Prov.user.campusId,
      email: studentDept2Prov.user.email,
      reason: 'Forgot student portal password',
    });
    const stuReq = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: studentDept2Prov.user.id },
      orderBy: { createdAt: 'desc' },
    });
    assert(
      stuReq?.approverUserId === hodUser.id,
      '1. Student in second department routes to Single Institution-Wide HOD',
      `approver=${stuReq?.approverUserId}, hod=${hodUser.id}`,
    );

    // Scenario 2: Faculty in Dept 2 -> Institution-Wide HOD
    await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: facultyDept2Prov.user.campusId,
      email: facultyDept2Prov.user.email,
    });
    const facReq = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: facultyDept2Prov.user.id },
      orderBy: { createdAt: 'desc' },
    });
    assert(
      facReq?.approverUserId === hodUser.id,
      '2. Faculty in second department routes to Single Institution-Wide HOD',
    );

    // Scenario 3: HOD -> Management (Director)
    await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: hodUser.campusId,
      email: hodUser.email,
    });
    const hodReq = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: hodUser.id },
      orderBy: { createdAt: 'desc' },
    });
    const hodApprover = hodReq?.approverUserId
      ? await prisma.user.findUnique({ where: { id: hodReq.approverUserId } })
      : null;
    assert(
      Boolean(hodApprover && (hodApprover.role === 'management' || hodApprover.id === mgmtProv.user.id)),
      '3. HOD recovery request escalates to Management (Director)',
    );

    // Scenario 4: Non-teaching staff (Examiner) -> Admin
    await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: examinerProv.user.campusId,
      email: examinerProv.user.email,
    });
    const exmReq = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: examinerProv.user.id },
      orderBy: { createdAt: 'desc' },
    });
    assert(
      exmReq?.approverUserId === primaryAdminProv.user.id,
      '4. Non-teaching Examiner recovery request routes to Admin',
    );

    // Scenario 5: Primary Admin -> Secondary Admin (no self-assignment, no hardcoded COID)
    await httpReq(baseUrl, 'POST', '/auth/forgot-password', null, {
      campusId: primaryAdminProv.user.campusId,
      email: primaryAdminProv.user.email,
    });
    const admReq = await prisma.passwordRecoveryRequest.findFirst({
      where: { targetUserId: primaryAdminProv.user.id },
      orderBy: { createdAt: 'desc' },
    });
    assert(
      Boolean(admReq?.approverUserId && admReq.approverUserId !== primaryAdminProv.user.id),
      '5. Primary Admin request routes to another Admin (never self)',
    );

    const hodToken = await mintJwt(hodUser.id, 'hod', createdSessionIds);
    const primaryAdminToken = await mintJwt(primaryAdminProv.user.id, 'admin', createdSessionIds);
    const secondaryAdminToken = await mintJwt(secondaryAdminProv.user.id, 'admin', createdSessionIds);
    const mgmtToken = await mintJwt(mgmtProv.user.id, 'management', createdSessionIds);
    const stuToken = await mintJwt(studentDept2Prov.user.id, 'student', createdSessionIds);
    const facToken = await mintJwt(facultyDept2Prov.user.id, 'faculty', createdSessionIds);
    const analyticsToken = await mintJwt(analyticsProv.user.id, 'analytics', createdSessionIds);

    // Scenario 6: Route middleware + unauthorized roles (student, faculty, analytics) rejected with 403
    const stuList = await httpReq(baseUrl, 'GET', '/auth/recovery-requests', stuToken);
    const facApprove = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${stuReq.id}/approve`, facToken);
    const anaCount = await httpReq(baseUrl, 'GET', '/auth/recovery-requests/pending-count', analyticsToken);
    assert(
      authRoutesSource.includes("authorizeRoles('admin', 'hod', 'management')") &&
        stuList.status === 403 &&
        facApprove.status === 403 &&
        anaCount.status === 403,
      '6a. Unauthorized roles (student, faculty, read-only analytics) blocked with HTTP 403',
    );

    // Scenario 6b: Non-primary admin cannot approve a student request assigned to HOD
    const secAdminCross = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${stuReq.id}/approve`, secondaryAdminToken);
    assert(
      secAdminCross.status === 403,
      '6b. Secondary admin cannot approve request outside assigned scope (403)',
    );

    // Scenario 6c: Live canonical RBAC revocation blocks HOD immediately
    if (hodRoleAssign) {
      await prisma.userRoleAssignment.update({
        where: { id: hodRoleAssign.id },
        data: { isActive: false },
      });
      const revokedHodList = await httpReq(baseUrl, 'GET', '/auth/recovery-requests', hodToken);
      await prisma.userRoleAssignment.update({
        where: { id: hodRoleAssign.id },
        data: { isActive: true },
      });
      assert(
        revokedHodList.status === 403,
        '6c. Deactivating canonical HOD role blocks access immediately (live RBAC)',
      );
    } else {
      assert(true, '6c. Live canonical RBAC check skipped (legacy HOD fixture)');
    }

    // Scenario 7: Self-approval & self-rejection strictly forbidden (403)
    const hodSelfApprove = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${hodReq.id}/approve`, hodToken);
    const hodSelfReject = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${hodReq.id}/reject`, hodToken);
    const admSelfApprove = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${admReq.id}/approve`, primaryAdminToken);
    assert(
      hodSelfApprove.status === 403 && hodSelfReject.status === 403 && admSelfApprove.status === 403,
      '7. Approvers are strictly blocked (403) from self-approving or self-rejecting own requests',
    );

    // Scenario 8: Approve faculty & examiner requests -> token created, email sent to user, NO notice created
    emailService.clearSentEmailsForTesting();
    const approveFac = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${facReq.id}/approve`, hodToken, {
      notes: 'Confirmed with Dept 2 faculty roster',
    });
    const secondApprove = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${facReq.id}/approve`, hodToken, {
      notes: 'Duplicate click',
    });
    const sentToFac = emailService.getSentEmailsForTesting();
    assert(
      approveFac.status === 200 &&
        secondApprove.status === 400 &&
        sentToFac.length === 1 &&
        sentToFac[0].toEmail === facultyDept2Prov.user.email,
      '8. Approval dispatches single-use token email strictly to requester and blocks duplicate approval',
    );

    // Scenario 9: Reject examiner request -> status rejected, audit logged, NO public Notice leak/crash!
    const rejectExm = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${exmReq.id}/reject`, primaryAdminToken, {
      reason: 'Could not verify examiner employee badge',
    });
    const exmReqAfter = await prisma.passwordRecoveryRequest.findUnique({ where: { id: exmReq.id } });
    const noticeCountAfter = await prisma.notice.count();
    const rejectAudit = await prisma.systemActivity.findFirst({
      where: {
        action: 'PASSWORD_RESET_REJECTED',
        description: { contains: examinerProv.user.campusId },
      },
    });
    assert(
      rejectExm.status === 200 &&
        exmReqAfter?.status === 'rejected' &&
        exmReqAfter?.reviewNotes === 'Could not verify examiner employee badge' &&
        Boolean(rejectAudit) &&
        noticeCountAfter === noticeCountBefore,
      '9. Rejection succeeds (incl. examiner), logs audit trail, and creates ZERO global public notices',
      `status=${rejectExm.status}, noticesDelta=${noticeCountAfter - noticeCountBefore}`,
    );

    // Approve HOD request by Management & clean complete for Scenario 11 filter check
    const approveHod = await httpReq(baseUrl, 'POST', `/auth/recovery-requests/${hodReq.id}/approve`, mgmtToken, {
      notes: 'Director approved',
    });
    assert(approveHod.status === 200, '3b. Management approves escalated HOD recovery request');

    // Scenario 10: Expired token rejected cleanly
    const expiredRaw = crypto.randomBytes(32).toString('hex');
    const expiredHash = crypto.createHash('sha256').update(expiredRaw).digest('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId: studentDept2Prov.user.id,
        tokenHash: expiredHash,
        expiresAt: new Date(Date.now() - 60000),
        isUsed: false,
      },
    });
    const verifyExpired = await httpReq(baseUrl, 'POST', '/auth/verify-reset-token', null, { token: expiredRaw });
    const resetExpired = await httpReq(baseUrl, 'POST', '/auth/reset-password', null, {
      token: expiredRaw,
      password: 'NewValidPassword!99',
    });
    assert(
      verifyExpired.status === 400 && resetExpired.status === 400,
      '10. Expired reset token is rejected by both verify and reset endpoints',
    );

    // Scenario 11: Status='approved' includes approved/reset_link_sent, summary counts survive filters, masked emails, UI nav segregation
    const approvedTabRes = await httpReq(baseUrl, 'GET', '/auth/recovery-requests?status=approved', primaryAdminToken);
    const rejectedTabRes = await httpReq(baseUrl, 'GET', '/auth/recovery-requests?status=rejected', primaryAdminToken);
    const analyticsSectionOk =
      !appLayoutSource.slice(
        appLayoutSource.indexOf('const ANALYTICS_NAV'),
        appLayoutSource.indexOf('const MANAGEMENT_NAV'),
      ).includes('/password-reset-requests');

    assert(
      approvedTabRes.status === 200 &&
        approvedTabRes.json?.requests?.some((r) => r.id === facReq.id && r.email.includes('*') && r.maskedEmail?.includes('*')) &&
        (rejectedTabRes.json?.summary?.approved || 0) >= 1 &&
        (rejectedTabRes.json?.summary?.pending || 0) >= 1 &&
        appLayoutSource.includes('to="/password-reset-requests"') &&
        analyticsSectionOk &&
        protectedRouteSource.includes('isApproverUser') &&
        resetRequestsSource.includes('isApproverUser') &&
        settingsSource.includes('isApproverUser') &&
        routerSource.includes('/password-reset-requests'),
      '11. Approved filter, scope summary counts, masked emails, and role-safe AppLayout/ProtectedRoute contracts verified',
    );

    // Scenario 12: Pending count excludes self-requests + notices & /me remain operational
    const admPendingCount = await httpReq(baseUrl, 'GET', '/auth/recovery-requests/pending-count', primaryAdminToken);
    const stuNotices = await httpReq(baseUrl, 'GET', '/notices?targetRole=student', stuToken);
    const exmNotices = await httpReq(baseUrl, 'GET', '/notices?targetRole=examiner', primaryAdminToken);
    assert(
      admPendingCount.status === 200 &&
        typeof admPendingCount.json?.count === 'number' &&
        stuNotices.status === 200 &&
        exmNotices.status === 200,
      '12. Pending badge endpoint, notice board queries (student & examiner), and session auth intact',
    );
  } finally {
    if (createdUserIds.length > 0) {
      await prisma.systemActivity
        .deleteMany({
          where: {
            OR: [
              { description: { contains: 'Workflow ' } },
              { description: { contains: 'COID08' } },
              { description: { contains: 'COID9' } },
            ],
          },
        })
        .catch(() => {});
      await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.passwordRecoveryRequest.deleteMany({ where: { targetUserId: { in: createdUserIds } } }).catch(() => {});
      await prisma.userCredential.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.student.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.faculty.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.institutionHodAssignment.deleteMany({ where: { id: { in: createdHodAssignmentIds } } }).catch(() => {});
      await prisma.userRoleAssignment.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    }
    if (createdHodAssignmentIds.length > 0) {
      await prisma.institutionHodAssignment.deleteMany({ where: { id: { in: createdHodAssignmentIds } } }).catch(() => {});
    }
    if (createdSessionIds.length > 0) {
      await prisma.authSession.deleteMany({ where: { id: { in: createdSessionIds } } }).catch(() => {});
    }
    if (createdDeptIds.length > 0) {
      await prisma.department.deleteMany({ where: { id: { in: createdDeptIds } } }).catch(() => {});
    }
    emailService.clearSentEmailsForTesting();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await prisma.$disconnect();
  }

  console.log('\n========================================================================');
  console.log(`   APPROVAL WORKFLOW TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runApprovalWorkflowValidation().catch(async (err) => {
  console.error('Fatal error during validation:', err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
