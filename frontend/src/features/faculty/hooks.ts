import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  getFacultyById,
  getFacultyWorkload,
  getFacultyLeaves,
  createFacultyLeave,
  getStudents,
  getCourses,
  getTimetables,
  markAttendance,
  getAssignedExaminations,
  saveDraftMarks,
  submitMarksForApproval,
  submitExamResults,
} from '@/api/apiCall';
import type { LeaveRequestInput, AttendanceMarkInput } from '@/api/apiInterface';
import { queryKeys } from '@/lib/queryKeys';

export function useFacultyProfile() {
  const { user } = useAuth();
  const facultyId = user?.facultyProfile?.id;

  return useQuery({
    queryKey: queryKeys.faculty.profile(facultyId),
    queryFn: async () => {
      if (!facultyId) throw new Error('No faculty profile found');
      return await getFacultyById({ id: facultyId });
    },
    enabled: !!facultyId,
  });
}

export function useFacultyWorkload() {
  const { user } = useAuth();
  const facultyId = user?.facultyProfile?.id;

  return useQuery({
    queryKey: queryKeys.faculty.workload(facultyId),
    queryFn: async () => {
      if (!facultyId) throw new Error('No faculty profile found');
      return await getFacultyWorkload({ id: facultyId });
    },
    enabled: !!facultyId,
  });
}

export function useFacultyLeaves() {
  const { user } = useAuth();
  const facultyId = user?.facultyProfile?.id;

  return useQuery({
    queryKey: queryKeys.faculty.leaves(facultyId),
    queryFn: async () => {
      if (!facultyId) throw new Error('No faculty profile found');
      return await getFacultyLeaves(facultyId);
    },
    enabled: !!facultyId,
  });
}

export function useCreateFacultyLeave() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const facultyId = user?.facultyProfile?.id;

  return useMutation({
    mutationFn: (input: LeaveRequestInput) => {
      if (!facultyId) throw new Error('No faculty profile found');
      return createFacultyLeave(facultyId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.leaves(facultyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.profile(facultyId) });
    },
  });
}

export function useFacultyTimetable() {
  const { user } = useAuth();
  const facultyId = user?.facultyProfile?.id;

  return useQuery({
    queryKey: queryKeys.faculty.timetable(facultyId),
    queryFn: async () => {
      if (!facultyId) throw new Error('No faculty profile found');
      return await getTimetables({ facultyId });
    },
    enabled: !!facultyId,
  });
}

export function useFacultyStudents() {
  const { data: profile } = useFacultyProfile();

  return useQuery({
    queryKey: queryKeys.faculty.students(profile?.department),
    queryFn: () => getStudents({ department: profile?.department }),
    enabled: !!profile?.department,
  });
}

export function useFacultyCourses() {
  const { data: profile } = useFacultyProfile();

  return useQuery({
    queryKey: queryKeys.faculty.courses(profile?.department),
    queryFn: () => getCourses({ department: profile?.department }),
    enabled: !!profile?.department,
  });
}

export function useMarkAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AttendanceMarkInput) => markAttendance(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.student.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

export function useAssignedExaminations() {
  return useQuery({
    queryKey: queryKeys.faculty.assignedExams(),
    queryFn: () => getAssignedExaminations(),
  });
}

export function useSaveDraftMarks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      courseId,
      courseCode,
      results,
    }: {
      examId: string;
      courseId?: string;
      courseCode?: string;
      results: Array<{ studentId: string; internalScore: number; endSemScore: number }>;
    }) => saveDraftMarks(examId, { courseId, courseCode, results }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.assignedExams() });
    },
  });
}

export function useSubmitMarksForApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      examId,
      courseId,
      courseCode,
      results,
    }: {
      examId: string;
      courseId?: string;
      courseCode?: string;
      results: Array<{ studentId: string; internalScore: number; endSemScore: number }>;
    }) => submitMarksForApproval(examId, { courseId, courseCode, results }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.assignedExams() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.examinations() });
    },
  });
}

export function useSubmitExamResults() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitExamResults,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.assignedExams() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.examinations() });
    },
  });
}
