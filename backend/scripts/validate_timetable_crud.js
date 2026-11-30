/**
 * PR #21 Timetable CRUD, Institution-Wide HOD Auth, Conflict & CSV Validation
 *
 * Exercises real Express middleware + timetableController against a disposable
 * PostgreSQL test database (non-Neon) using strictly synthetic isolated accounts.
 */

'use strict';

const crypto = require('crypto');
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
const timetableRoutes = require('../dist/routes/timetableRoutes').default;
const { createSession } = require('../dist/services/sessionService');

let passed = 0;
let failed = 0;

function assert(condition, label, details) {
  if (condition) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${details ? ' — ' + details : ''}`);
  }
}

async function httpReq(baseUrl, method, path, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON response (e.g. CSV)
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function signForUser(userId, roleCode, createdSessionIds) {
  const { sessionId } = await createSession(userId, '127.0.0.1', 'validate-timetable');
  createdSessionIds.push(sessionId);
  return jwt.sign(
    { id: userId, role: roleCode, sid: sessionId, iat: Math.floor(Date.now() / 1000) },
    TEST_JWT_SECRET,
    { expiresIn: '1h' },
  );
}

async function createSyntheticUser(roleCode, runTag, createdUserIds, createdRoleAssignmentIds, createdSessionIds) {
  const uidSuffix = `${runTag}-${roleCode}-${crypto.randomBytes(2).toString('hex')}`;
  const roleRow = await prisma.appRole.findUnique({ where: { code: roleCode } });
  if (!roleRow) {
    throw new Error(`Missing canonical AppRole "${roleCode}"`);
  }
  const user = await prisma.user.create({
    data: {
      campusId: `TT${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      email: `tt-${uidSuffix}@campusone.test`,
      name: `TT Test ${roleCode}`,
      password: '$2a$10$dummyhashvalueforisolatedtestrunner00000000000000',
      role: roleCode,
    },
  });
  createdUserIds.push(user.id);

  const assign = await prisma.userRoleAssignment.create({
    data: {
      userId: user.id,
      roleId: roleRow.id,
      isActive: true,
    },
  });
  createdRoleAssignmentIds.push(assign.id);

  const token = await signForUser(user.id, roleCode, createdSessionIds);
  return { user, token };
}

async function run() {
  console.log('\n=== Timetable CRUD & Institution-Wide HOD Validation ===\n');

  const app = express();
  app.use(express.json());
  app.use('/api/academics/timetable', timetableRoutes);

  let server;
  const runTag = crypto.randomBytes(3).toString('hex');
  const createdSessionIds = [];
  const createdUserIds = [];
  const createdRoleAssignmentIds = [];
  const createdEntryIds = new Set();
  let tempDeptId = null;
  let tempHodAssignmentId = null;
  const TEST_SEMESTER = 9;
  const TEST_SECTION_A = 'Z';
  const TEST_SECTION_B = 'Y';

  try {
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api/academics/timetable`;

    const departments = await prisma.department.findMany({ orderBy: { code: 'asc' } });
    const courses = await prisma.course.findMany({ orderBy: { code: 'asc' } });
    const facultyList = await prisma.faculty.findMany({
      include: { department: true },
      orderBy: { employeeCode: 'asc' },
    });

    if (departments.length < 1 || courses.length < 2 || facultyList.length < 2) {
      throw new Error('Seeded database must contain at least 1 department, 2 courses, and 2 faculty members');
    }

    const adminAuth = await createSyntheticUser('admin', runTag, createdUserIds, createdRoleAssignmentIds, createdSessionIds);
    const studentAuth = await createSyntheticUser('student', runTag, createdUserIds, createdRoleAssignmentIds, createdSessionIds);
    const facultyAuth = await createSyntheticUser('faculty', runTag, createdUserIds, createdRoleAssignmentIds, createdSessionIds);

    // Resolve or provision a single active Institution-Wide HOD without disturbing pre-existing fixtures
    let hodUser = null;
    let hodOwnDeptId = null;
    const activeHod = await prisma.institutionHodAssignment.findFirst({
      where: { isActive: true },
      include: { user: { include: { facultyProfile: true } } },
    });

    if (activeHod?.user) {
      hodUser = activeHod.user;
      hodOwnDeptId = activeHod.user.facultyProfile?.departmentId || null;
    } else {
      const existingHodAssign = await prisma.userRoleAssignment.findFirst({
        where: { isActive: true, role: { code: 'hod' } },
        include: { user: { include: { facultyProfile: true } } },
      });

      const institution = await prisma.institution.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!institution) {
        throw new Error('Seeded database must contain at least 1 Institution record');
      }

      if (existingHodAssign?.user) {
        hodUser = existingHodAssign.user;
        hodOwnDeptId = existingHodAssign.user.facultyProfile?.departmentId || null;
      } else {
        const synHod = await createSyntheticUser('hod', runTag, createdUserIds, createdRoleAssignmentIds, createdSessionIds);
        hodUser = synHod.user;
      }

      const createdHodAssign = await prisma.institutionHodAssignment.create({
        data: {
          institutionId: institution.id,
          userId: hodUser.id,
          isActive: true,
        },
      });
      tempHodAssignmentId = createdHodAssign.id;
    }

    const hodToken = await signForUser(hodUser.id, 'hod', createdSessionIds);

    // Pick or temporarily create a department distinct from HOD's faculty department (when applicable)
    let crossDept = departments.find((d) => d.id !== hodOwnDeptId) || null;
    if (!crossDept) {
      const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      crossDept = await prisma.department.create({
        data: {
          code: `TV${suffix}`,
          name: `Temp Validation Engineering ${suffix}`,
        },
      });
      tempDeptId = crossDept.id;
    }

    const deptCourse = courses.find((c) => c.departmentId === crossDept.id) || courses[0];
    const otherCourse = courses.find((c) => c.id !== deptCourse.id) || courses[0];
    const facA = facultyList[0];
    const facB = facultyList[1];

    const roomTagA = `VT-${crypto.randomBytes(2).toString('hex')}-101`;
    const roomTagB = `VT-${crypto.randomBytes(2).toString('hex')}-102`;

    // T1: Admin saves 2 timetable entries
    const t1 = await httpReq(baseUrl, 'POST', '/save', adminAuth.token, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_A,
      entries: [
        {
          dayOfWeek: 'Monday',
          period: 1,
          courseId: deptCourse.id,
          facultyId: facA.id,
          roomNumber: roomTagA,
        },
        {
          dayOfWeek: 'Tuesday',
          period: 2,
          courseId: otherCourse.id,
          facultyId: facB.id,
          roomNumber: roomTagB,
        },
      ],
    });
    assert(
      t1.status === 200 && t1.json?.success === true && Array.isArray(t1.json?.entries) && t1.json.entries.length === 2,
      'T1: Admin saveTimetable returns 200 with persisted entry IDs',
      `status=${t1.status}, body=${t1.text}`,
    );
    (t1.json?.entries || []).forEach((e) => e.id && createdEntryIds.add(e.id));

    // T2: Institution-Wide HOD saves across another department (must NOT be 403 blocked)
    const t2 = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_A,
      entries: [
        {
          dayOfWeek: 'Monday',
          period: 1,
          courseId: deptCourse.id,
          facultyId: facA.id,
          roomNumber: roomTagA,
        },
        {
          dayOfWeek: 'Wednesday',
          period: 3,
          courseId: otherCourse.id,
          facultyId: facB.id,
          roomNumber: roomTagB,
        },
      ],
    });
    assert(
      t2.status === 200 && Array.isArray(t2.json?.entries) && t2.json.entries.length === 2,
      'T2: Institution-Wide HOD can save timetable for any department',
      `status=${t2.status}, body=${t2.text}`,
    );
    const savedEntriesT2 = t2.json?.entries || [];
    savedEntriesT2.forEach((e) => e.id && createdEntryIds.add(e.id));

    // T3: Input & FK validation returns 400 and preserves existing DB rows transactionally
    const blankRoomRes = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_A,
      entries: [
        {
          dayOfWeek: 'Thursday',
          period: 1,
          courseId: deptCourse.id,
          facultyId: facA.id,
          roomNumber: '   ',
        },
      ],
    });
    assert(blankRoomRes.status === 400, 'T3a: Blank roomNumber rejects with 400', `status=${blankRoomRes.status}`);

    const badCourseRes = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_A,
      entries: [
        {
          dayOfWeek: 'Thursday',
          period: 1,
          courseId: 'non-existent-course-id-check',
          facultyId: facA.id,
          roomNumber: roomTagA,
        },
      ],
    });
    assert(badCourseRes.status === 400, 'T3b: Invalid courseId FK rejects with 400 (not 500)', `status=${badCourseRes.status}`);

    const badFacultyRes = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_A,
      entries: [
        {
          dayOfWeek: 'Thursday',
          period: 1,
          courseId: deptCourse.id,
          facultyId: 'non-existent-faculty-id-check',
          roomNumber: roomTagA,
        },
      ],
    });
    assert(badFacultyRes.status === 400, 'T3c: Invalid facultyId FK rejects with 400 (not 500)', `status=${badFacultyRes.status}`);

    const preservedRes = await httpReq(
      baseUrl,
      'GET',
      `/?department=${encodeURIComponent(crossDept.name)}&semester=${TEST_SEMESTER}&section=${TEST_SECTION_A}`,
      hodToken,
    );
    assert(
      preservedRes.status === 200 && Array.isArray(preservedRes.json?.entries) && preservedRes.json.entries.length === 2,
      'T3d: Failed save attempts preserve prior cohort entries untouched',
      `count=${preservedRes.json?.entries?.length}`,
    );

    // T4: Faculty & Room conflict detection across cohorts -> 409
    const facConflict = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_B,
      entries: [
        {
          dayOfWeek: 'Monday',
          period: 1,
          courseId: otherCourse.id,
          facultyId: facA.id,
          roomNumber: `OTHER-${roomTagA}`,
        },
      ],
    });
    assert(facConflict.status === 409, 'T4a: Cross-section faculty double-booking returns 409', `status=${facConflict.status}`);

    const roomConflict = await httpReq(baseUrl, 'POST', '/save', hodToken, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_B,
      entries: [
        {
          dayOfWeek: 'Monday',
          period: 1,
          courseId: otherCourse.id,
          facultyId: facB.id,
          roomNumber: roomTagA,
        },
      ],
    });
    assert(roomConflict.status === 409, 'T4b: Cross-section room double-booking returns 409', `status=${roomConflict.status}`);

    // T5: RBAC rejects student & faculty on save/delete
    const stuSave = await httpReq(baseUrl, 'POST', '/save', studentAuth.token, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_B,
      entries: [],
    });
    const facSave = await httpReq(baseUrl, 'POST', '/save', facultyAuth.token, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_B,
      entries: [],
    });
    assert(stuSave.status === 403 && facSave.status === 403, 'T5a: Student and Faculty receive 403 on POST /save');

    const firstId = savedEntriesT2[0]?.id;
    const secondId = savedEntriesT2[1]?.id;
    const stuDel = await httpReq(baseUrl, 'DELETE', `/${encodeURIComponent(firstId)}`, studentAuth.token);
    assert(stuDel.status === 403, 'T5b: Student receives 403 on DELETE /:id');

    // T6: Delete single lecture by ID leaves sibling entry intact, second delete returns 404
    const delById = await httpReq(baseUrl, 'DELETE', `/${encodeURIComponent(firstId)}`, hodToken);
    assert(delById.status === 200 && delById.json?.success === true, 'T6a: DELETE /:id removes targeted lecture', `status=${delById.status}`);

    const delAgain = await httpReq(baseUrl, 'DELETE', `/${encodeURIComponent(firstId)}`, hodToken);
    assert(delAgain.status === 404, 'T6b: Deleting already removed lecture returns 404', `status=${delAgain.status}`);

    const afterOneDelete = await httpReq(
      baseUrl,
      'GET',
      `/?department=${encodeURIComponent(crossDept.name)}&semester=${TEST_SEMESTER}&section=${TEST_SECTION_A}`,
      hodToken,
    );
    assert(
      afterOneDelete.json?.entries?.length === 1 && afterOneDelete.json.entries[0].id === secondId,
      'T6c: Sibling entry remains intact after single-lecture ID delete',
    );

    // T7: Delete remaining lecture by coordinates
    const delByCoord = await httpReq(
      baseUrl,
      'DELETE',
      `/?department=${encodeURIComponent(crossDept.name)}&semester=${TEST_SEMESTER}&section=${TEST_SECTION_A}&dayOfWeek=Wednesday&period=3`,
      hodToken,
    );
    assert(delByCoord.status === 200 && delByCoord.json?.success === true, 'T7: DELETE by schedule coordinates removes matching lecture', `status=${delByCoord.status}`);

    // T8: CSV Export neutralizes formula-injection payloads
    const formulaSave = await httpReq(baseUrl, 'POST', '/save', adminAuth.token, {
      department: crossDept.name,
      semester: TEST_SEMESTER,
      section: TEST_SECTION_B,
      entries: [
        {
          dayOfWeek: 'Friday',
          period: 4,
          courseId: deptCourse.id,
          facultyId: facA.id,
          roomNumber: '=CMD("calc")',
        },
      ],
    });
    assert(formulaSave.status === 200, 'T8a: Save formula-like room test row');
    (formulaSave.json?.entries || []).forEach((e) => e.id && createdEntryIds.add(e.id));

    const csvRes = await httpReq(
      baseUrl,
      'GET',
      `/export?department=${encodeURIComponent(crossDept.name)}&semester=${TEST_SEMESTER}&section=${TEST_SECTION_B}`,
      hodToken,
    );
    const ct = csvRes.headers.get('content-type') || '';
    assert(
      csvRes.status === 200 && ct.includes('text/csv') && csvRes.text.includes("'=CMD("),
      'T8b: CSV export returns text/csv and escapes formula-leading cells',
      `status=${csvRes.status}, ct=${ct}`,
    );
  } finally {
    await prisma.timetableEntry
      .deleteMany({
        where: {
          OR: [
            { id: { in: Array.from(createdEntryIds) } },
            { semester: TEST_SEMESTER, section: { in: [TEST_SECTION_A, TEST_SECTION_B] } },
          ],
        },
      })
      .catch(() => {});

    if (tempDeptId) {
      await prisma.department.delete({ where: { id: tempDeptId } }).catch(() => {});
    }
    if (tempHodAssignmentId) {
      await prisma.institutionHodAssignment.delete({ where: { id: tempHodAssignmentId } }).catch(() => {});
    }
    if (createdSessionIds.length > 0) {
      await prisma.authSession
        .deleteMany({ where: { id: { in: createdSessionIds } } })
        .catch(() => {});
    }
    if (createdRoleAssignmentIds.length > 0) {
      await prisma.userRoleAssignment
        .deleteMany({ where: { id: { in: createdRoleAssignmentIds } } })
        .catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await prisma.user
        .deleteMany({ where: { id: { in: createdUserIds } } })
        .catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await prisma.$disconnect();
  }

  console.log(`\nTimetable CRUD Summary: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Fatal error in validate_timetable_crud:', err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
