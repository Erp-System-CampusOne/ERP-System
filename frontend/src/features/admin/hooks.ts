import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getStudents,
  getFacultyList,
  getDepartments,
  getCourses,
  getNotices,
  getFeeStructures,
  getFeeTransactions,
  getFeeDefaulters,
  getExaminations,
  getInstitutionalOverview,
  getRolePermissions,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  createStudent,
  updateStudent,
  deleteStudent,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  createNotice,
  updateNotice,
  deleteNotice,
  pinNotice,
  createExamination,
  updateExamination,
  deleteExamination,
  releaseHallTickets,
  remindFaculty,
  createCourse,
  updateCourse,
  deleteCourse,
  updateRolePermissions,
  updateAdmissionStatus,
  getTimetables,
  saveTimetable,
  deleteTimetableEntry,
  createAdminUser,
  getDocumentQueueTyped,
  approveDocumentRequest,
  rejectDocumentRequest,
  getExaminers,
  assignExaminer,
  getDepartmentHods,
  relieveInstitutionHod,
  promoteFacultyToHod,
} from '@/api/apiCall';
import type { DepartmentInput } from '@/api/apiInterface';
import { queryKeys } from '@/lib/queryKeys';

export function useStudentsList() {
  return useQuery({
    queryKey: queryKeys.admin.students(),
    queryFn: () => getStudents({}),
  });
}

export function useStudentMutations() {
  const queryClient = useQueryClient();
  const invalidateStudents = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.students() });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.metrics() });
    queryClient.invalidateQueries({ queryKey: queryKeys.faculty.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.analytics.overview() });
  };
  return {
    create: useMutation({ mutationFn: createStudent, onSuccess: invalidateStudents }),
    update: useMutation({ mutationFn: updateStudent, onSuccess: invalidateStudents }),
    remove: useMutation({ mutationFn: deleteStudent, onSuccess: invalidateStudents }),
  };
}

export function useFacultyList() {
  return useQuery({
    queryKey: queryKeys.admin.faculty(),
    queryFn: () => getFacultyList({}),
  });
}

export function useFacultyMutations() {
  const queryClient = useQueryClient();
  const invalidateFaculty = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.faculty() });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.metrics() });
    queryClient.invalidateQueries({ queryKey: queryKeys.faculty.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.analytics.overview() });
  };
  return {
    create: useMutation({ mutationFn: createFaculty, onSuccess: invalidateFaculty }),
    update: useMutation({ mutationFn: updateFaculty, onSuccess: invalidateFaculty }),
    remove: useMutation({ mutationFn: deleteFaculty, onSuccess: invalidateFaculty }),
  };
}

export function useDepartments() {
  return useQuery({
    queryKey: queryKeys.admin.departments(),
    queryFn: () => getDepartments(),
  });
}

export function useDepartmentMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.hodsRoot() });
  };
  return {
    create: useMutation({ mutationFn: createDepartment, onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, ...input }: { id: string } & DepartmentInput) => updateDepartment(id, input),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: deleteDepartment, onSuccess: invalidate }),
  };
}

export function useCourses() {
  return useQuery({
    queryKey: queryKeys.admin.courses(),
    queryFn: () => getCourses({}),
  });
}

export function useCourseMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.courses() });
    queryClient.invalidateQueries({ queryKey: queryKeys.student.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.faculty.all });
  };
  return {
    create: useMutation({ mutationFn: createCourse, onSuccess: invalidate }),
    update: useMutation({ mutationFn: updateCourse, onSuccess: invalidate }),
    remove: useMutation({ mutationFn: deleteCourse, onSuccess: invalidate }),
  };
}

export function useNotices() {
  return useQuery({
    queryKey: queryKeys.admin.notices(),
    queryFn: () => getNotices({}),
  });
}

export function useNoticeMutations() {
  const queryClient = useQueryClient();
  const invalidateNotices = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.notices() });
    queryClient.invalidateQueries({ queryKey: queryKeys.student.notices() });
    queryClient.invalidateQueries({ queryKey: queryKeys.layout.noticesRoot() });
  };
  return {
    create: useMutation({ mutationFn: createNotice, onSuccess: invalidateNotices }),
    update: useMutation({
      mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof updateNotice>[1]) =>
        updateNotice(id, input),
      onSuccess: invalidateNotices,
    }),
    remove: useMutation({ mutationFn: deleteNotice, onSuccess: invalidateNotices }),
    pin: useMutation({ mutationFn: pinNotice, onSuccess: invalidateNotices }),
  };
}

export function useFeeStructures() {
  return useQuery({
    queryKey: queryKeys.finance.structures(),
    queryFn: () => getFeeStructures(),
  });
}

export function useFeeTransactions() {
  return useQuery({
    queryKey: queryKeys.finance.transactions(),
    queryFn: () => getFeeTransactions({}),
  });
}

export function useFeeDefaulters() {
  return useQuery({
    queryKey: queryKeys.finance.defaulters(),
    queryFn: () => getFeeDefaulters({}),
  });
}

export function useExaminations() {
  return useQuery({
    queryKey: queryKeys.admin.examinations(),
    queryFn: () => getExaminations({}),
  });
}

export function useExaminationMutations() {
  const queryClient = useQueryClient();
  const invalidateExams = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.examinations() });
    queryClient.invalidateQueries({ queryKey: queryKeys.student.examinations() });
    queryClient.invalidateQueries({ queryKey: queryKeys.faculty.assignedExams() });
  };
  return {
    create: useMutation({ mutationFn: createExamination, onSuccess: invalidateExams }),
    update: useMutation({
      mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof updateExamination>[1]) =>
        updateExamination(id, input),
      onSuccess: invalidateExams,
    }),
    remove: useMutation({ mutationFn: deleteExamination, onSuccess: invalidateExams }),
    releaseHallTickets: useMutation({ mutationFn: releaseHallTickets, onSuccess: invalidateExams }),
    remindFaculty: useMutation({ mutationFn: remindFaculty, onSuccess: invalidateExams }),
  };
}

export function useRoles() {
  return useQuery({
    queryKey: queryKeys.admin.roles(),
    queryFn: () => getRolePermissions(),
  });
}

export function useRoleMutations() {
  const queryClient = useQueryClient();
  return {
    updatePermissions: useMutation({
      mutationFn: ({ role, permissions }: { role: string; permissions: string[] }) =>
        updateRolePermissions(role, { permissions }),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles() }),
    }),
  };
}

export function useAdmissionMutations() {
  const queryClient = useQueryClient();
  return {
    updateStatus: useMutation({
      mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof updateAdmissionStatus>[1]) =>
        updateAdmissionStatus(id, input),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.admissions() }),
    }),
  };
}

export function useTimetables(
  department?: string,
  semester?: number,
  section?: string
) {
  return useQuery({
    queryKey: queryKeys.admin.timetables(department, semester, section),
    queryFn: () => getTimetables({ department, semester, section }),
    enabled: Boolean(department),
  });
}

export function useTimetableMutations() {
  const queryClient = useQueryClient();
  const invalidateTimetables = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.timetablesRoot() });
    queryClient.invalidateQueries({ queryKey: queryKeys.student.timetableRoot() });
    queryClient.invalidateQueries({ queryKey: queryKeys.faculty.all });
  };
  return {
    save: useMutation({ mutationFn: saveTimetable, onSuccess: invalidateTimetables }),
    deleteEntry: useMutation({ mutationFn: deleteTimetableEntry, onSuccess: invalidateTimetables }),
  };
}

export function useInstitutionalMetrics() {
  return useQuery({
    queryKey: queryKeys.admin.metrics(),
    queryFn: () => getInstitutionalOverview(),
  });
}

export function useCreateAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.faculty() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.students() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.examiners() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.hodsRoot() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.metrics() });
    },
  });
}

export function useDocumentQueue(status?: string) {
  return useQuery({
    queryKey: queryKeys.admin.documentQueue(status),
    queryFn: async () => {
      const res = await getDocumentQueueTyped(status);
      return res.documents || [];
    },
  });
}

export function useDocumentMutations() {
  const queryClient = useQueryClient();
  const invalidateDocs = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'documentQueue'] });
    queryClient.invalidateQueries({ queryKey: queryKeys.student.all });
  };
  return {
    approve: useMutation({
      mutationFn: ({ id, documentUrl }: { id: string; documentUrl?: string }) =>
        approveDocumentRequest(id, { documentUrl }),
      onSuccess: invalidateDocs,
    }),
    reject: useMutation({
      mutationFn: ({ id, rejectionReason }: { id: string; rejectionReason: string }) =>
        rejectDocumentRequest(id, { rejectionReason }),
      onSuccess: invalidateDocs,
    }),
  };
}

export function useExaminers() {
  return useQuery({
    queryKey: queryKeys.admin.examiners(),
    queryFn: async () => {
      const res = await getExaminers();
      return res.examiners || [];
    },
  });
}

export function useAssignExaminerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: assignExaminer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.examiners() });
      queryClient.invalidateQueries({ queryKey: queryKeys.faculty.assignedExams() });
    },
  });
}

export function useInstitutionHod() {
  return useQuery({
    queryKey: queryKeys.admin.hodInstitution(),
    queryFn: () => getDepartmentHods(),
  });
}

export function useRelieveInstitutionHod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: relieveInstitutionHod,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.hodsRoot() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.faculty() });
    },
  });
}

export function usePromoteFacultyToHod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: promoteFacultyToHod,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.hodsRoot() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.faculty() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
    },
  });
}
