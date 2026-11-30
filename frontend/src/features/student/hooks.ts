import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  getStudentById,
  getStudentAttendance,
  getStudentGrades,
  getStudentFees,
  getCourses,
  getCourseById,
  getTimetables,
  getNotices,
  getExaminations,
  getLibraryCirculation,
  getStudentDocuments,
  recordFeePayment,
  requestDocument,
} from '@/api/apiCall';
import type { PaymentInput } from '@/api/apiInterface';
import { queryKeys } from '@/lib/queryKeys';

export function useStudentProfile() {
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useQuery({
    queryKey: queryKeys.student.profile(studentId),
    queryFn: async () => {
      if (!studentId) throw new Error('No student profile found');
      return await getStudentById({ id: studentId });
    },
    enabled: !!studentId,
  });
}

export function useStudentAttendance() {
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useQuery({
    queryKey: queryKeys.student.attendance(studentId),
    queryFn: async () => {
      if (!studentId) throw new Error('No student profile found');
      return await getStudentAttendance({ id: studentId });
    },
    enabled: !!studentId,
  });
}

export function useStudentGrades() {
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useQuery({
    queryKey: queryKeys.student.grades(studentId),
    queryFn: async () => {
      if (!studentId) throw new Error('No student profile found');
      return await getStudentGrades({ id: studentId });
    },
    enabled: !!studentId,
  });
}

export function useStudentFees() {
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useQuery({
    queryKey: queryKeys.student.fees(studentId),
    queryFn: async () => {
      if (!studentId) throw new Error('No student profile found');
      return await getStudentFees({ id: studentId });
    },
    enabled: !!studentId,
  });
}

export function useSubmitStudentFeePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PaymentInput) => recordFeePayment(input),
    onSuccess: (_transaction, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.student.fees(variables.studentId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

export function useStudentCourses() {
  const { data: profile } = useStudentProfile();

  return useQuery({
    queryKey: queryKeys.student.courses(profile?.department, profile?.semester),
    queryFn: () => getCourses({ department: profile?.department, semester: profile?.semester }),
    enabled: !!profile,
  });
}

export function useCourseDetails(courseId: string | null) {
  return useQuery({
    queryKey: queryKeys.student.courseDetails(courseId),
    queryFn: async () => {
      if (!courseId) throw new Error('No course id');
      return await getCourseById({ id: courseId });
    },
    enabled: !!courseId,
  });
}

export function useStudentTimetable() {
  const { data: profile } = useStudentProfile();

  return useQuery({
    queryKey: queryKeys.student.timetable(profile?.section, profile?.semester, profile?.department),
    queryFn: () =>
      getTimetables({
        section: profile?.section,
        semester: profile?.semester,
        department: profile?.department,
      }),
    enabled: !!profile?.section && !!profile?.semester,
  });
}

export function useNotices() {
  return useQuery({
    queryKey: queryKeys.student.notices(),
    queryFn: () => getNotices({ targetRole: 'student' }),
  });
}

export function useStudentLibrary() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.student.library(user?.id),
    queryFn: async () => {
      if (!user?.id) return [];
      const data = await getLibraryCirculation(user.id);
      return data || [];
    },
    enabled: !!user?.id,
  });
}

export function useExaminations() {
  return useQuery({
    queryKey: queryKeys.student.examinations(),
    queryFn: () => getExaminations({}),
  });
}

export function useStudentDocuments() {
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useQuery({
    queryKey: queryKeys.student.documents(studentId),
    queryFn: async () => {
      if (!studentId) throw new Error('No student profile found');
      return await getStudentDocuments({ id: studentId });
    },
    enabled: !!studentId,
  });
}

export function useRequestDocument() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const studentId = user?.studentProfile?.id;

  return useMutation({
    mutationFn: ({ documentName, purpose }: { documentName: string; purpose?: string }) =>
      requestDocument({ documentName, purpose, studentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.student.documents(studentId) });
      queryClient.invalidateQueries({ queryKey: ['admin', 'documentQueue'] });
    },
  });
}
