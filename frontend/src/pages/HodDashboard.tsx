import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  BookOpen,
  GraduationCap,
  Calendar,
  FileCheck,
  Award,
  Building2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatCard } from '@/components/shared/StatCard';
import { AddStudentDialog } from '@/components/shared/AddStudentDialog';
import { AddStaffDialog } from '@/components/shared/AddStaffDialog';
import { AssignExaminerDialog } from '@/components/shared/AssignExaminerDialog';
import { TimetableBuilderBoard } from '@/components/shared/TimetableBuilderBoard';
import { DocumentClearancePanel } from '@/components/shared/DocumentClearancePanel';
import { HodOverviewTab } from '@/components/hod/HodOverviewTab';
import { HodStudentsTab } from '@/components/hod/HodStudentsTab';
import { HodFacultyTab } from '@/components/hod/HodFacultyTab';
import { HodCoursesTab } from '@/components/hod/HodCoursesTab';
import { useAuth } from '@/contexts/AuthContext';
import {
  useDepartments,
  useStudentsList,
  useFacultyList,
  useCourses,
  useDocumentQueue,
} from '@/features/admin/hooks';
import type { Course, Department, DocumentQueueItem, Faculty, Student } from '@/api/apiInterface';

type HodTab = 'overview' | 'students' | 'faculty' | 'courses' | 'timetable' | 'documents';
type DeptStudent = Student & { departmentId?: string };
type DeptFaculty = Faculty & { departmentId?: string; user?: { name?: string; email?: string } };

const VALID_TABS: HodTab[] = [
  'overview',
  'students',
  'faculty',
  'courses',
  'timetable',
  'documents',
];

function DivisionSelector({
  departments,
  effectiveDeptId,
  onSelect,
}: {
  departments: Department[];
  effectiveDeptId: string;
  onSelect: (id: string) => void;
}) {
  if (departments.length <= 1) return null;
  return (
    <div className="flex items-center gap-2">
      <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />
      <Select value={effectiveDeptId} onValueChange={onSelect}>
        <SelectTrigger className="h-9 w-56 text-xs font-medium">
          <SelectValue placeholder="Division..." />
        </SelectTrigger>
        <SelectContent>
          {departments.map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.name} ({d.code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function HodDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as HodTab | null;
  const activeTab: HodTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview';

  const setActiveTab = (tab: HodTab) => {
    setSearchParams({ tab });
  };

  const { data: departments = [] } = useDepartments();
  const { data: studentsData = [], isLoading: loadingStudents } = useStudentsList();
  const { data: facultyData = [], isLoading: loadingFaculty } = useFacultyList();
  const { data: coursesData = [], isLoading: loadingCourses } = useCourses();
  const { data: documentRequests = [], isLoading: loadingDocs } = useDocumentQueue();

  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [timetableSemester, setTimetableSemester] = useState(1);
  const [timetableSection, setTimetableSection] = useState('A');
  const [initialApproveDoc, setInitialApproveDoc] = useState<DocumentQueueItem | null>(null);

  const effectiveDeptId = selectedDeptId || departments[0]?.id || '';
  const activeDepartment = departments.find((d) => d.id === effectiveDeptId) || departments[0];
  const deptName = activeDepartment?.name || 'Department of Computer Science';

  const deptStudents = useMemo(
    () =>
      (studentsData as DeptStudent[]).filter(
        (s) => !effectiveDeptId || s.department === deptName || s.departmentId === effectiveDeptId
      ),
    [studentsData, effectiveDeptId, deptName]
  );

  const deptFaculty = useMemo(
    () =>
      (facultyData as DeptFaculty[]).filter(
        (f) => !effectiveDeptId || f.department === deptName || f.departmentId === effectiveDeptId
      ),
    [facultyData, effectiveDeptId, deptName]
  );

  const deptCourses = useMemo(
    () =>
      (coursesData as Course[]).filter(
        (c) => !effectiveDeptId || c.department === deptName || c.departmentId === effectiveDeptId
      ),
    [coursesData, effectiveDeptId, deptName]
  );

  const typedDocs = documentRequests as DocumentQueueItem[];
  const pendingDocs = useMemo(
    () => typedDocs.filter((d) => d.status === 'pending'),
    [typedDocs]
  );

  const statsGrid = useMemo(() => {
    if (activeTab === 'students') {
      return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Students"
            value={deptStudents.length}
            subtext={`Active in ${deptName}`}
            icon={GraduationCap}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Fees Cleared"
            value={deptStudents.filter((s) => s.feeStatus === 'paid').length}
            subtext="Paid in full"
            icon={CheckCircle2}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Fees Pending"
            value={
              deptStudents.filter((s) => s.feeStatus === 'due' || s.feeStatus === 'partial').length
            }
            subtext="Partial or due"
            icon={AlertCircle}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Active Cohorts"
            value={new Set(deptStudents.map((s) => s.batch || `Sem ${s.semester}`)).size}
            subtext="Academic batches"
            icon={Clock}
            iconBgClassName="bg-primary text-primary-foreground"
          />
        </div>
      );
    }
    if (activeTab === 'faculty') {
      const computeHours = (f: DeptFaculty) =>
        f.weeklyWorkloadHours || deptCourses.filter((c) => c.facultyId === f.id).length * 4;
      const totalHrs = deptFaculty.reduce((acc, f) => acc + computeHours(f), 0);
      return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Faculty"
            value={deptFaculty.length}
            subtext="Department staff"
            icon={Users}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Balanced Load"
            value={deptFaculty.filter((f) => computeHours(f) <= 16).length}
            subtext="≤ 16 hours / week"
            icon={CheckCircle2}
            iconBgClassName="bg-success text-white"
          />
          <StatCard
            label="Heavy Load"
            value={deptFaculty.filter((f) => computeHours(f) > 16).length}
            subtext="> 16 hours / week"
            icon={AlertCircle}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Teaching Load"
            value={`${totalHrs}h`}
            subtext="Weekly departmental total"
            icon={Clock}
            iconBgClassName="bg-primary text-primary-foreground"
          />
        </div>
      );
    }
    if (activeTab === 'courses') {
      return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Courses"
            value={deptCourses.length}
            subtext="Curriculum subjects"
            icon={BookOpen}
            iconBgClassName="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Theory Modules"
            value={deptCourses.filter((c) => c.type !== 'lab').length}
            subtext="Lecture courses"
            icon={BookOpen}
            iconBgClassName="bg-info text-white"
          />
          <StatCard
            label="Lab Practicals"
            value={deptCourses.filter((c) => c.type === 'lab').length}
            subtext="Laboratory sessions"
            icon={Sparkles}
            iconBgClassName="bg-warning text-white"
          />
          <StatCard
            label="Faculty Allocated"
            value={`${deptCourses.filter((c) => Boolean(c.facultyId)).length}/${deptCourses.length}`}
            subtext="Assigned instructors"
            icon={CheckCircle2}
            iconBgClassName="bg-success text-white"
          />
        </div>
      );
    }
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Enrolled Students"
          value={deptStudents.length}
          subtext={`Registered in ${deptName}`}
          icon={GraduationCap}
          iconBgClassName="bg-primary text-primary-foreground"
        />
        <StatCard
          label="Department Faculty"
          value={deptFaculty.length}
          subtext="Teaching & research staff"
          icon={Users}
          iconBgClassName="bg-info text-white"
        />
        <StatCard
          label="Active Courses"
          value={deptCourses.length}
          subtext="Curriculum syllabus"
          icon={BookOpen}
          iconBgClassName="bg-success text-white"
        />
        <StatCard
          label="Document Clearances"
          value={pendingDocs.length}
          subtext={pendingDocs.length > 0 ? 'Awaiting approval' : 'All requests cleared'}
          icon={FileCheck}
          iconBgClassName={
            pendingDocs.length > 0 ? 'bg-warning text-white' : 'bg-muted text-muted-foreground'
          }
        />
      </div>
    );
  }, [activeTab, deptStudents, deptFaculty, deptCourses, pendingDocs.length, deptName]);

  return (
    <PageShell
      title={`Academic Command Center — ${deptName}`}
      subtitle={`Executive Leadership • ${user?.name || 'Head of Department'} • Departmental Oversight & Governance`}
      icon={Award}
      badge={
        user?.campusId ? (
          <Badge variant="primarySubtle" className="font-mono text-xs">
            {user.campusId}
          </Badge>
        ) : undefined
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <DivisionSelector
            departments={departments}
            effectiveDeptId={effectiveDeptId}
            onSelect={setSelectedDeptId}
          />
          <AddStudentDialog
            defaultDepartment={deptName}
            defaultDepartmentId={effectiveDeptId}
            triggerText="+ Student"
            size="sm"
          />
          <AddStaffDialog
            role="faculty"
            roleLabel="Faculty"
            defaultDepartmentId={effectiveDeptId}
            variant="outline"
            size="sm"
          />
          <AssignExaminerDialog
            departmentName={deptName}
            triggerText="+ Examiner"
            variant="outline"
            size="sm"
          />
        </div>
      }
      headerContent={statsGrid}
    >
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as HodTab)}
        className="space-y-6"
      >
        <div className="overflow-x-auto pb-1">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="students">Students ({deptStudents.length})</TabsTrigger>
            <TabsTrigger value="faculty">Faculty ({deptFaculty.length})</TabsTrigger>
            <TabsTrigger value="courses">Courses ({deptCourses.length})</TabsTrigger>
            <TabsTrigger value="timetable">
              <Calendar className="w-4 h-4 mr-1" /> Timetable
            </TabsTrigger>
            <TabsTrigger value="documents">
              Documents {pendingDocs.length > 0 && `(${pendingDocs.length})`}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-0">
          <HodOverviewTab
            deptName={deptName}
            effectiveDeptId={effectiveDeptId}
            deptFaculty={deptFaculty}
            deptCourses={deptCourses}
            pendingDocs={pendingDocs}
            loadingFaculty={loadingFaculty}
            loadingDocs={loadingDocs}
            onNavigateTab={(tab) => setActiveTab(tab as HodTab)}
            onSelectApproveDoc={(doc) => {
              setInitialApproveDoc(doc);
              setActiveTab('documents');
            }}
          />
        </TabsContent>

        <TabsContent value="students" className="mt-0">
          <HodStudentsTab students={deptStudents} isLoading={loadingStudents} />
        </TabsContent>

        <TabsContent value="faculty" className="mt-0">
          <HodFacultyTab
            deptName={deptName}
            faculty={deptFaculty}
            courses={deptCourses}
            isLoading={loadingFaculty}
          />
        </TabsContent>

        <TabsContent value="courses" className="mt-0">
          <HodCoursesTab
            deptName={deptName}
            deptId={effectiveDeptId}
            courses={deptCourses}
            faculty={deptFaculty}
            isLoading={loadingCourses}
          />
        </TabsContent>

        <TabsContent value="timetable" className="mt-0">
          <TimetableBuilderBoard
            departmentName={activeDepartment?.name || deptName}
            departmentId={effectiveDeptId}
            semester={timetableSemester}
            onSemesterChange={setTimetableSemester}
            section={timetableSection}
            onSectionChange={setTimetableSection}
            courses={deptCourses}
            faculty={deptFaculty}
          />
        </TabsContent>

        <TabsContent value="documents" className="mt-0">
          <DocumentClearancePanel
            documents={typedDocs}
            isLoading={loadingDocs}
            initialApprovingDoc={initialApproveDoc}
            onClearInitialApprovingDoc={() => setInitialApproveDoc(null)}
          />
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
