import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createFeeStructure,
  getFeeStructures,
  getFeeTransactions,
  getFeeDefaulters,
  updateFeeTransactionStatus,
} from '@/api/apiCall';
import type { FeeStructureInput, UpdateFeeTransactionStatusInput } from '@/api/apiInterface';
import { queryKeys } from '@/lib/queryKeys';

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

export function useCreateFeeStructure() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: FeeStructureInput) => createFeeStructure(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.student.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

export function useUpdateFeeTransactionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateFeeTransactionStatusInput) => updateFeeTransactionStatus(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.student.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.metrics() });
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}
