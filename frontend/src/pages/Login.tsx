import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  Shield,
  ArrowRight,
  Eye,
  EyeOff,
  DollarSign,
  Library,
  BarChart3,
  Briefcase,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { AuthShell } from '@/components/shared/AuthShell';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboardPath } from '@/lib/dashboardRoutes';
import { extractApiErrorMessage } from '@/lib/utils';

const PORTAL_PILLS = [
  { name: 'Student', icon: GraduationCap, color: 'bg-success text-white' },
  { name: 'Faculty', icon: Users, color: 'bg-info text-white' },
  { name: 'Admin', icon: Shield, color: 'bg-primary text-primary-foreground' },
  { name: 'Finance', icon: DollarSign, color: 'bg-warning text-white' },
  { name: 'Library', icon: Library, color: 'bg-destructive text-destructive-foreground' },
  { name: 'Analytics', icon: BarChart3, color: 'bg-info text-white' },
  { name: 'HOD', icon: Briefcase, color: 'bg-primary text-primary-foreground' },
] as const;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedId = identifier.trim().toUpperCase();
    if (!trimmedId || !password.trim()) {
      setError('Please enter your Campus ID and password');
      return;
    }

    if (trimmedId.includes('@')) {
      setError('Email login is disabled. Please log in using your Campus ID (e.g., COID1001).');
      return;
    }

    if (!/^COID\d+$/i.test(trimmedId)) {
      setError('Invalid Campus ID format. Campus ID must be in the format COID#### (e.g., COID1001).');
      return;
    }

    setIsLoading(true);
    try {
      const loggedInUser = await login({
        campusId: trimmedId,
        identifier: trimmedId,
        password,
      });

      const from = (location.state as Record<string, string> | null)?.from;
      if (from && from !== '/') {
        navigate(from, { replace: true });
      } else {
        const userRole = loggedInUser?.role || 'student';
        navigate(getDashboardPath(userRole), { replace: true });
      }
    } catch (err: unknown) {
      setError(extractApiErrorMessage(err, 'Invalid Campus ID or password. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome Back"
      description="Enter your registered Campus ID and password to access your dashboard"
      leftExtra={
        <div className="grid grid-cols-4 gap-2">
          {PORTAL_PILLS.map((dept) => {
            const Icon = dept.icon;
            return (
              <div
                key={dept.name}
                className="flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border border-border/60 bg-background/40 backdrop-blur-sm"
              >
                <div className={`w-8 h-8 rounded-lg ${dept.color} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-medium text-foreground/80 leading-tight text-center">
                  {dept.name}
                </span>
              </div>
            );
          })}
        </div>
      }
      footerNote="Student and staff accounts are provisioned directly by your Department HOD or Administrator."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="campusId" className="text-sm font-semibold">
              Campus ID
            </Label>
            <span className="text-xs text-muted-foreground font-mono">Format: COID####</span>
          </div>
          <Input
            id="campusId"
            name="campusId"
            type="text"
            placeholder="e.g., COID1001"
            value={identifier}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              const val = e.target.value.toUpperCase();
              setIdentifier(val);
              if (val.includes('@')) {
                setError('Email login is disabled. Please enter your Campus ID (e.g., COID1001).');
              } else if (val && !/^COID/i.test(val) && val.length >= 4) {
                setError(
                  'Campus ID must begin with COID (e.g., COID1001). Alternative identifiers like email, roll number, or username are not permitted.'
                );
              } else {
                setError('');
              }
            }}
            className="h-11 font-mono uppercase tracking-wide placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
            autoComplete="username"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-sm font-semibold">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
              className="h-11 pr-10"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm font-medium border border-destructive/20"
          >
            {error}
          </div>
        )}

        <Button
          type="submit"
          className="w-full h-12 text-base font-bold uppercase tracking-wide"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <Spinner size="sm" className="text-current" />
              Signing in...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              Sign In <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>

        <div className="text-center">
          <Link to="/forgot-password" className="text-sm text-primary hover:underline font-medium">
            Forgot your password?
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
