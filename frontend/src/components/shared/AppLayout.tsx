import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Users,
  Shield,
  Library,
  BarChart3,
  GraduationCap,
  Home,
  Calendar,
  BookMarked,
  FileText,
  DollarSign,
  ClipboardList,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  Moon,
  Sun,
  ChevronDown,
  FileCheck,
  ShieldCheck,
  Pin,
  AlertTriangle,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  getNotices,
  getPendingRecoveryRequestsCount,
  listRecoveryRequests,
} from '@/api/apiCall';
import type { Notice, PasswordRecoveryRequestRecord } from '@/api/apiInterface';
import { cn, safeFormatDate } from '@/lib/utils';
import { queryKeys } from '@/lib/queryKeys';
import { hasAnyRole } from '@/lib/rbac';
import { isApproverUser } from '@/lib/approver';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { UserAvatar } from '@/components/shared/UserAvatar';

const STUDENT_NAV = [
  { href: '/student', label: 'Dashboard', icon: Home },
  { href: '/student/courses', label: 'Courses', icon: BookOpen },
  { href: '/student/attendance', label: 'Attendance', icon: ClipboardList },
  { href: '/student/timetable', label: 'Timetable', icon: Calendar },
  { href: '/student/exams', label: 'Exams', icon: FileText },
  { href: '/student/fees', label: 'Fees', icon: DollarSign },
  { href: '/student/library', label: 'Library', icon: Library },
  { href: '/student/documents', label: 'Documents', icon: FileText },
];

const FACULTY_NAV = [
  { href: '/faculty', label: 'Dashboard', icon: Home },
  { href: '/faculty/attendance', label: 'Attendance', icon: ClipboardList },
  { href: '/faculty/classes', label: 'Classes', icon: Users },
  { href: '/faculty/grading', label: 'Grading', icon: BookMarked },
  { href: '/faculty/leaves', label: 'Leaves', icon: Calendar },
  { href: '/faculty/timetable', label: 'Timetable', icon: Calendar },
];

const HOD_NAV = [
  { href: '/hod', label: 'Command Center', icon: Home },
  { href: '/hod?tab=students', label: 'Students', icon: GraduationCap },
  { href: '/hod?tab=faculty', label: 'Faculty & Workload', icon: Users },
  { href: '/hod?tab=courses', label: 'Course Allocation', icon: BookOpen },
  { href: '/hod?tab=timetable', label: 'Timetable Builder', icon: Calendar },
  { href: '/hod?tab=documents', label: 'Document Requests', icon: FileCheck },
  { href: '/password-reset-requests', label: 'Reset Requests', icon: KeyRound },
];

const ADMIN_NAV = [
  { href: '/admin', label: 'Dashboard', icon: Home },
  { href: '/admin/students', label: 'Students', icon: GraduationCap },
  { href: '/admin/faculty', label: 'Faculty', icon: Users },
  { href: '/admin/hod', label: 'HODs', icon: ShieldCheck },
  { href: '/admin/academics', label: 'Academics', icon: BookOpen },
  { href: '/admin/timetable-builder', label: 'Timetable', icon: Calendar },
  { href: '/admin/examinations', label: 'Exams', icon: FileText },
  { href: '/admin/notices', label: 'Notices', icon: Bell },
  { href: '/password-reset-requests', label: 'Reset Requests', icon: KeyRound },
  { href: '/finance', label: 'Finance', icon: DollarSign },
  { href: '/library', label: 'Library', icon: Library },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/roles', label: 'Roles', icon: Shield },
];

const FINANCE_NAV = [
  { href: '/finance', label: 'Dashboard', icon: Home },
  { href: '/finance/structures', label: 'Fee Structures', icon: DollarSign },
  { href: '/finance/dues', label: 'Dues', icon: ClipboardList },
  { href: '/finance/transactions', label: 'Transactions', icon: DollarSign },
  { href: '/finance/reports', label: 'Reports', icon: BarChart3 },
];

const LIBRARY_NAV = [
  { href: '/library', label: 'Dashboard', icon: Home },
  { href: '/library/catalog', label: 'Catalog', icon: BookOpen },
  { href: '/library/circulation', label: 'Circulation', icon: BookMarked },
  { href: '/library/fines', label: 'Fines', icon: DollarSign },
];

const ANALYTICS_NAV = [
  { href: '/analytics', label: 'Overview', icon: Home },
  { href: '/analytics/academic-performance', label: 'Academic', icon: BookOpen },
  { href: '/analytics/placement', label: 'Placement', icon: GraduationCap },
  { href: '/analytics/financial-health', label: 'Financial', icon: DollarSign },
];

const MANAGEMENT_NAV = [
  ...ANALYTICS_NAV,
  { href: '/password-reset-requests', label: 'Reset Requests', icon: KeyRound },
];

const ROLE_CONFIG: Record<string, { nav: typeof STUDENT_NAV; title: string; color: string }> = {
  student: { nav: STUDENT_NAV, title: 'Student Portal', color: 'bg-success' },
  faculty: { nav: FACULTY_NAV, title: 'Faculty Portal', color: 'bg-info' },
  admin: { nav: ADMIN_NAV, title: 'Admin Console', color: 'bg-primary' },
  hod: { nav: HOD_NAV, title: 'HOD Command Center', color: 'bg-primary' },
  finance_officer: { nav: FINANCE_NAV, title: 'Finance Office', color: 'bg-warning' },
  librarian: { nav: LIBRARY_NAV, title: 'Library System', color: 'bg-primary' },
  management: { nav: MANAGEMENT_NAV, title: 'Analytics', color: 'bg-info' },
  analytics: { nav: ANALYTICS_NAV, title: 'Analytics', color: 'bg-info' },
  examiner: { nav: FACULTY_NAV, title: 'Examiner Portal', color: 'bg-primary' },
};

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout, role } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [activeNoticeModal, setActiveNoticeModal] = useState<Notice | null>(null);
  const [activeNotificationTab, setActiveNotificationTab] = useState<'notices' | 'resets'>('notices');

  const userDept =
    user?.department ||
    user?.studentProfile?.department?.name ||
    user?.facultyProfile?.department?.name;

  const isApprover = isApproverUser(user, role);
  const isAdminUser = hasAnyRole(user, ['admin', 'super_admin'], role);

  const { data: pendingRecoveryData } = useQuery({
    queryKey: [...queryKeys.layout.pendingRecoveryCount(), role, user?.id],
    queryFn: async () => {
      try {
        return await getPendingRecoveryRequestsCount();
      } catch {
        return { success: true, count: 0 };
      }
    },
    enabled: !!user && isApprover,
    refetchInterval: 15000,
    staleTime: 5000,
  });

  const { data: recoveryRequestsData, isLoading: isRecoveryLoading } = useQuery({
    queryKey: [...queryKeys.layout.pendingRecoveryRequests(), role, user?.id],
    queryFn: async () => {
      try {
        return await listRecoveryRequests({ status: 'pending_approval' });
      } catch {
        return { success: true, requests: [] };
      }
    },
    enabled: !!user && isApprover,
    refetchInterval: 15000,
    staleTime: 5000,
  });

  const pendingRequests: PasswordRecoveryRequestRecord[] =
    isApprover && recoveryRequestsData?.requests ? recoveryRequestsData.requests : [];
  const pendingResetCount =
    isApprover && pendingRecoveryData?.success
      ? Math.max(pendingRecoveryData.count || 0, pendingRequests.length)
      : pendingRequests.length;

  const {
    data: notices = [],
    isLoading: isNoticesLoading,
    isError: isNoticesError,
    refetch: refetchNotices,
  } = useQuery<Notice[]>({
    queryKey: queryKeys.layout.notices(role, userDept),
    queryFn: () =>
      getNotices({
        targetRole: isAdminUser ? undefined : role,
        department: userDept || undefined,
      }),
    enabled: !!user,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const currentUserId = user?.id;
  const [seenOverridesByUser, setSeenOverridesByUser] = useState<Record<string, string[]>>({});
  const seenNoticeIds: string[] = React.useMemo(() => {
    if (!currentUserId) return [];
    if (seenOverridesByUser[currentUserId]) return seenOverridesByUser[currentUserId];
    try {
      const stored = localStorage.getItem(`campusone_seen_notices_${currentUserId}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }, [currentUserId, seenOverridesByUser]);

  const markAllAsSeen = () => {
    if (!currentUserId || notices.length === 0) return;
    const allIds = Array.from(new Set([...seenNoticeIds, ...notices.map((n) => n.id)]));
    setSeenOverridesByUser((prev) => ({ ...prev, [currentUserId]: allIds }));
    try {
      localStorage.setItem(`campusone_seen_notices_${currentUserId}`, JSON.stringify(allIds));
    } catch (e) {
      console.error('Failed to store seen notices', e);
    }
  };

  const markNoticeAsSeen = (id: string) => {
    if (!currentUserId || seenNoticeIds.includes(id)) return;
    const updated = [...seenNoticeIds, id];
    setSeenOverridesByUser((prev) => ({ ...prev, [currentUserId]: updated }));
    try {
      localStorage.setItem(`campusone_seen_notices_${currentUserId}`, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to store seen notice', e);
    }
  };

  const totalNotices = notices.length;
  const unreadNotices = notices.filter((n) => !seenNoticeIds.includes(n.id));
  const hasUnread = unreadNotices.length > 0;
  const hasUrgent = unreadNotices.some((n) => n.isUrgent);

  const totalBadgeCount = isApprover
    ? unreadNotices.length + pendingResetCount
    : unreadNotices.length;

  const roleKey = (role || user?.role || '').toLowerCase();
  const config =
    ROLE_CONFIG[roleKey] ||
    (roleKey === 'principal' || roleKey === 'director'
      ? ROLE_CONFIG.management
      : ROLE_CONFIG.student);
  const navItems = config?.nav || STUDENT_NAV;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const isNavItemActive = (itemHref: string) => {
    const currentPath = location.pathname;
    const currentSearch = location.search;
    const currentFullUrl = currentPath + currentSearch;

    if (currentFullUrl === itemHref) return true;
    if (itemHref.includes('?')) return currentFullUrl === itemHref;
    if (currentSearch && currentSearch !== '' && currentSearch !== '?tab=overview') {
      return false;
    }
    if (currentPath === itemHref) return true;

    const dashboardRoots = [
      '/admin',
      '/student',
      '/faculty',
      '/hod',
      '/finance',
      '/library',
      '/analytics',
    ];
    return !dashboardRoots.includes(itemHref) && currentPath.startsWith(`${itemHref}/`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b-2 border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex h-16 items-center px-4 md:px-6">
          <Link to="/" className="flex items-center gap-3 mr-6">
            <div className="p-2 rounded-lg bg-primary text-primary-foreground">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="font-display text-xl font-bold hidden sm:inline-block">
              Campus<span className="text-primary">One</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center justify-center gap-0.5 flex-1 overflow-hidden">
            {navItems.map((item) => {
              const isActive = isNavItemActive(item.href);
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>
                    <Link
                      to={item.href}
                      aria-label={item.label}
                      className={cn(
                        'group flex items-center gap-0 px-2.5 py-2 rounded-lg text-sm font-medium transition-all duration-200 overflow-hidden shrink-0',
                        isActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                      )}
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span
                        className={cn(
                          'overflow-hidden whitespace-nowrap transition-all duration-200 ease-in-out',
                          isActive
                            ? 'max-w-[160px] ml-1.5 opacity-100'
                            : 'max-w-0 group-hover:max-w-[140px] group-hover:ml-1.5 opacity-0 group-hover:opacity-100'
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent>{item.label}</TooltipContent>
                </Tooltip>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 ml-auto">
            {/* Notification Bell Popover */}
            <Popover
              open={isNotificationsOpen}
              onOpenChange={(open) => {
                setIsNotificationsOpen(open);
                if (open && isApprover && pendingResetCount > 0 && unreadNotices.length === 0) {
                  setActiveNotificationTab('resets');
                }
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 relative"
                  aria-label={`Notifications${totalBadgeCount > 0 ? ` (${totalBadgeCount} unread)` : ''}`}
                >
                  <Bell className="w-5 h-5" />
                  {totalBadgeCount > 0 ? (
                    <span
                      className={cn(
                        'absolute -top-1 -right-1 flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[10px] font-bold shadow-sm',
                        hasUrgent || (isApprover && pendingResetCount > 0)
                          ? 'bg-destructive text-destructive-foreground animate-pulse'
                          : 'bg-primary text-primary-foreground'
                      )}
                    >
                      {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
                    </span>
                  ) : (
                    totalNotices > 0 &&
                    hasUnread && (
                      <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                        {hasUrgent && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
                        )}
                        <span
                          className={cn(
                            'relative inline-flex rounded-full h-2.5 w-2.5',
                            hasUrgent ? 'bg-destructive' : 'bg-primary'
                          )}
                        />
                      </span>
                    )
                  )}
                </Button>
              </PopoverTrigger>

              <PopoverContent className="w-80 sm:w-96 p-0 overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/40">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-primary" />
                    <h3 className="font-display text-sm font-bold">Notifications</h3>
                    {totalBadgeCount > 0 ? (
                      <StatusBadge variant="destructive" className="font-mono text-[11px] px-1.5 py-0">
                        {totalBadgeCount} new
                      </StatusBadge>
                    ) : totalNotices > 0 ? (
                      <StatusBadge variant="muted" className="font-mono text-[11px] px-1.5 py-0">
                        {totalNotices}
                      </StatusBadge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    {activeNotificationTab === 'notices' && unreadNotices.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[11px] px-2 text-muted-foreground hover:text-foreground"
                        onClick={markAllAsSeen}
                      >
                        Mark all as read
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                      onClick={() => setIsNotificationsOpen(false)}
                      aria-label="Close notification panel"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {isApprover && (
                  <div className="flex border-b border-border bg-muted/20">
                    <button
                      type="button"
                      onClick={() => setActiveNotificationTab('notices')}
                      className={cn(
                        'flex-1 py-2 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors',
                        activeNotificationTab === 'notices'
                          ? 'border-primary text-primary bg-background'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      Notices
                      {unreadNotices.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-primary/10 text-primary font-bold">
                          {unreadNotices.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNotificationTab('resets')}
                      className={cn(
                        'flex-1 py-2 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors',
                        activeNotificationTab === 'resets'
                          ? 'border-primary text-primary bg-background'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Reset Requests
                      {pendingResetCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-destructive text-destructive-foreground font-bold">
                          {pendingResetCount}
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {isApprover && pendingResetCount > 0 && (
                  <div className="p-3 bg-warning/10 border-b border-warning/25 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1 rounded bg-warning/20 text-amber-700 dark:text-amber-400 shrink-0">
                        <KeyRound className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {pendingResetCount} Password Reset Request
                          {pendingResetCount > 1 ? 's' : ''} Pending
                        </p>
                        <p className="text-[10px] text-amber-700 dark:text-amber-400">
                          Awaiting your approval
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/password-reset-requests"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1 bg-warning/15 hover:bg-warning/25 px-2.5 py-1 rounded transition-colors shrink-0"
                    >
                      Review <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}

                <ScrollArea className="max-h-80">
                  <div className="divide-y divide-border/60">
                    {activeNotificationTab === 'resets' && isApprover ? (
                      isRecoveryLoading ? (
                        <div className="py-8 flex flex-col items-center justify-center text-muted-foreground gap-2">
                          <Spinner size="md" />
                          <span className="text-xs">Loading reset requests...</span>
                        </div>
                      ) : pendingRequests.length === 0 ? (
                        <EmptyState
                          icon={ShieldCheck}
                          title="No pending requests"
                          description="All password reset requests in your department have been reviewed."
                          className="py-8"
                        />
                      ) : (
                        pendingRequests.map((req) => (
                          <Link
                            key={req.id}
                            to="/password-reset-requests"
                            onClick={() => setIsNotificationsOpen(false)}
                            className="w-full text-left p-3.5 transition-colors hover:bg-muted/60 flex flex-col gap-1.5 group block"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-primary shrink-0" />
                                {req.targetUser?.name || 'User'}
                              </span>
                              <StatusBadge status="pending" className="text-[10px] px-1.5 py-0" />
                            </div>
                            <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                              <span>
                                COID:{' '}
                                <span className="font-mono font-medium text-foreground">
                                  {req.campusId || req.targetUser?.campusId || 'N/A'}
                                </span>
                                {req.department && ` • ${req.department}`}
                              </span>
                              <span>{safeFormatDate(req.createdAt, 'MMM d, h:mm a')}</span>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              Password recovery approval requested. Click to review.
                            </p>
                          </Link>
                        ))
                      )
                    ) : isNoticesLoading ? (
                      <div className="py-8 flex flex-col items-center justify-center text-muted-foreground gap-2">
                        <Spinner size="md" />
                        <span className="text-xs">Loading notices...</span>
                      </div>
                    ) : isNoticesError ? (
                      <ErrorState
                        asCard={false}
                        title="Failed to load notices"
                        message="Could not fetch latest announcements."
                        onRetry={() => refetchNotices()}
                        className="py-6"
                      />
                    ) : totalNotices === 0 ? (
                      <EmptyState
                        icon={Bell}
                        title="No notices found"
                        description="You are up to date. No new announcements for your role."
                        className="py-8"
                      />
                    ) : (
                      notices.map((notice) => (
                        <button
                          key={notice.id}
                          type="button"
                          onClick={() => {
                            markNoticeAsSeen(notice.id);
                            setActiveNoticeModal(notice);
                            setIsNotificationsOpen(false);
                          }}
                          className={cn(
                            'w-full text-left p-3.5 transition-colors hover:bg-muted/60 flex flex-col gap-1.5 group',
                            notice.isUrgent && 'bg-destructive/5 hover:bg-destructive/10'
                          )}
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {notice.isPinned && (
                              <StatusBadge status="pending" className="text-[10px] px-1.5 py-0">
                                <Pin className="w-2.5 h-2.5" /> Pinned
                              </StatusBadge>
                            )}
                            {notice.isUrgent && (
                              <StatusBadge status="urgent" className="text-[10px] px-1.5 py-0">
                                <AlertTriangle className="w-2.5 h-2.5" /> Urgent
                              </StatusBadge>
                            )}
                            {notice.category && (
                              <StatusBadge
                                status={notice.category}
                                className="text-[10px] px-1.5 py-0 uppercase"
                              />
                            )}
                            <span className="text-[11px] text-muted-foreground ml-auto">
                              {safeFormatDate(notice.publishedAt, 'MMM d')}
                            </span>
                          </div>
                          <p className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors line-clamp-1">
                            {notice.title}
                          </p>
                          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                            {notice.content}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </ScrollArea>

                <div className="p-2.5 bg-muted/30 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                  {activeNotificationTab === 'resets' && isApprover ? (
                    <Link
                      to="/password-reset-requests"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-primary hover:underline font-semibold flex items-center gap-1 w-full justify-center h-7 text-xs"
                    >
                      Open Approval Dashboard ({pendingResetCount}) <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : isAdminUser ? (
                    <Link
                      to="/admin/notices"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-primary hover:underline font-semibold flex items-center gap-1 w-full justify-center py-1"
                    >
                      Open Notices Manager <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <span className="text-[11px] text-muted-foreground mx-auto">
                      Filtered for {config?.title || role}
                    </span>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {/* Profile Dropdown Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 hidden sm:flex" aria-label="User profile menu">
                  <UserAvatar name={user?.name} src={user?.avatarUrl} size="md" />
                  <span className="font-medium text-sm max-w-[110px] truncate">
                    {user?.name || 'User'}
                  </span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <p className="font-semibold text-sm text-foreground truncate">{user?.name}</p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    {user?.campusId && (
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                        {user.campusId}
                      </span>
                    )}
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={toggleTheme}>
                  {isDark ? (
                    <Sun className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Moon className="w-4 h-4 text-sky-500" />
                  )}
                  {isDark ? 'Light Mode' : 'Dark Mode'}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/settings">
                    <Settings className="w-4 h-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label="Toggle navigation menu"
              aria-expanded={isSidebarOpen}
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isSidebarOpen && (
          <div className="md:hidden border-t-2 border-border bg-background">
            <div className="p-4 border-b border-border bg-muted/20">
              <div className="flex items-center gap-3">
                <UserAvatar name={user?.name} src={user?.avatarUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate">{user?.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {user?.campusId && (
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-primary/10 text-primary border border-primary/20">
                        {user.campusId}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground uppercase">{user?.role}</span>
                  </div>
                </div>
              </div>
            </div>

            <nav className="flex flex-col p-4 gap-1">
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setIsSidebarOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200',
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    {item.label}
                  </Link>
                );
              })}

              <div className="pt-2 mt-2 border-t border-border space-y-1">
                <Link
                  to="/settings"
                  onClick={() => setIsSidebarOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
                >
                  <Settings className="w-5 h-5" />
                  Account Settings
                </Link>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted text-left"
                >
                  {isDark ? (
                    <Sun className="w-5 h-5 text-amber-500" />
                  ) : (
                    <Moon className="w-5 h-5 text-sky-500" />
                  )}
                  {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 text-left"
                >
                  <LogOut className="w-5 h-5" />
                  Sign Out
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {activeNoticeModal && (
        <Dialog open={!!activeNoticeModal} onOpenChange={(open) => !open && setActiveNoticeModal(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <div className="flex items-center gap-2 mb-2">
                {activeNoticeModal.isPinned && (
                  <StatusBadge status="pending">
                    <Pin className="w-3 h-3" /> Pinned
                  </StatusBadge>
                )}
                {activeNoticeModal.isUrgent && (
                  <StatusBadge status="urgent">
                    <AlertTriangle className="w-3 h-3" /> Urgent Notice
                  </StatusBadge>
                )}
                {activeNoticeModal.category && (
                  <StatusBadge status={activeNoticeModal.category} className="uppercase" />
                )}
              </div>
              <DialogTitle className="text-xl font-display leading-snug">
                {activeNoticeModal.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Published on {safeFormatDate(activeNoticeModal.publishedAt, 'MMMM d, yyyy')}
                {activeNoticeModal.department
                  ? ` • Department: ${activeNoticeModal.department}`
                  : ' • Institution-Wide'}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 text-sm text-foreground whitespace-pre-wrap leading-relaxed border-t border-b">
              {activeNoticeModal.content}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setActiveNoticeModal(null)}>
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
