import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { PageShell } from '@/components/shared/PageShell';
import { TimetableBuilderBoard } from '@/components/shared/TimetableBuilderBoard';
import { useCourses, useDepartments, useFacultyList } from '@/features/admin/hooks';
import type { Course, Faculty } from '@/api/apiInterface';

export default function AdminTimetableBuilder() {
  const { data: coursesData } = useCourses();
  const { data: facultyData } = useFacultyList();
  const { data: departmentsData } = useDepartments();

  const courses: Course[] = Array.isArray(coursesData) ? coursesData : [];
  const faculty: Faculty[] = Array.isArray(facultyData) ? facultyData : [];
  const departments = Array.isArray(departmentsData) ? departmentsData : [];

  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedSemester, setSelectedSemester] = useState(4);
  const [selectedSection, setSelectedSection] = useState('A');

  const effectiveDepartment = selectedDepartment || departments[0]?.name || '';
  const selectedDeptObj = departments.find((d) => d.name === effectiveDepartment);

  return (
    <PageShell
      title="Timetable Builder"
      subtitle="Create and manage weekly department class schedules"
      icon={Calendar}
    >
      <TimetableBuilderBoard
        departmentName={effectiveDepartment}
        departmentId={selectedDeptObj?.id}
        departments={departments}
        onDepartmentChange={setSelectedDepartment}
        semester={selectedSemester}
        onSemesterChange={setSelectedSemester}
        section={selectedSection}
        onSectionChange={setSelectedSection}
        courses={courses}
        faculty={faculty}
      />
    </PageShell>
  );
}
