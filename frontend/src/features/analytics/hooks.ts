import { useQuery } from '@tanstack/react-query';
import {
  getInstitutionalOverview,
  getAdmissionsAnalytics,
  getAcademicPerformanceAnalytics,
  getPlacementAnalytics,
  getSystemActivity,
  getFinancialHealthAnalytics,
} from '@/api/apiCall';
import { queryKeys } from '@/lib/queryKeys';

export function useInstitutionalOverview() {
  return useQuery({
    queryKey: queryKeys.analytics.overview(),
    queryFn: () => getInstitutionalOverview(),
  });
}

export function useAdmissionsAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.admissions(),
    queryFn: () => getAdmissionsAnalytics(),
  });
}

export function useAcademicPerformanceAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.academic(),
    queryFn: () => getAcademicPerformanceAnalytics(),
  });
}

export function usePlacementAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.placement(),
    queryFn: () => getPlacementAnalytics(),
  });
}

export function useSystemActivity() {
  return useQuery({
    queryKey: queryKeys.analytics.activity(),
    queryFn: () => getSystemActivity(),
    refetchInterval: 30000,
  });
}

export function useFinancialHealthAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.financialHealth(),
    queryFn: () => getFinancialHealthAnalytics(),
  });
}
