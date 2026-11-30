import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getLibraryBooks,
  getLibraryFines,
  createLibraryBook,
  issueLibraryBook,
  returnLibraryBook,
  getLibraryCirculation,
  payLibraryFine,
} from '@/api/apiCall';
import type {
  CreateLibraryBookInput,
  IssueLibraryBookInput,
  ReturnLibraryBookInput,
} from '@/api/apiInterface';
import { queryKeys } from '@/lib/queryKeys';

export function useLibraryBooks() {
  return useQuery({
    queryKey: queryKeys.library.books(),
    queryFn: () => getLibraryBooks({}),
  });
}

export function useCirculationRecords() {
  return useQuery({
    queryKey: queryKeys.library.circulation(),
    queryFn: async () => {
      const data = await getLibraryCirculation();
      return data || [];
    },
  });
}

export function useLibraryFines() {
  return useQuery({
    queryKey: queryKeys.library.fines(),
    queryFn: () => getLibraryFines({}),
  });
}

function invalidateLibraryQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: queryKeys.library.all });
  queryClient.invalidateQueries({ queryKey: ['student', 'library'] });
}

export function useCreateLibraryBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLibraryBookInput) => createLibraryBook(input),
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useIssueLibraryBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: IssueLibraryBookInput) => issueLibraryBook(input),
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function useReturnLibraryBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReturnLibraryBookInput) => returnLibraryBook(input),
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}

export function usePayLibraryFine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fineId: string) => payLibraryFine(fineId),
    onSuccess: () => invalidateLibraryQueries(queryClient),
  });
}
