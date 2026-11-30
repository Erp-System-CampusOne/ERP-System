import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Mail, ArrowRight, CheckCircle, ShieldAlert } from 'lucide-react';

import { requestPasswordRecovery } from '@/api/apiCall';
import { cn, extractApiErrorDetails } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { AuthShell } from '@/components/shared/AuthShell';

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [campusId, setCampusId] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [submittedCampusId, setSubmittedCampusId] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [unconfiguredEmail, setUnconfiguredEmail] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setUnconfiguredEmail(false);

    const trimmedCampusId = campusId.trim();
    const trimmedEmail = email.trim();

    if (!trimmedCampusId) {
      setError('Please enter your official Campus ID (e.g. COID1001)');
      return;
    }

    if (!trimmedEmail) {
      setError('Please enter your registered institutional email address');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      const res = await requestPasswordRecovery({
        campusId: trimmedCampusId,
        email: trimmedEmail,
        reason: reason.trim() || undefined,
      });
      if (res && res.success) {
        setSubmittedCampusId(trimmedCampusId);
        setSubmittedEmail(trimmedEmail);
        setIsSubmitted(true);
      } else {
        setError(res?.message || 'Password recovery request could not be completed.');
      }
    } catch (err: unknown) {
      const details = extractApiErrorDetails(
        err,
        'Password recovery could not be processed. Please try again.'
      );
      if (details.code === 'EMAIL_SERVICE_NOT_CONFIGURED' || details.message.includes('not configured')) {
        setUnconfiguredEmail(true);
      }
      setError(details.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title={isSubmitted ? 'Recovery Request Submitted' : 'Password Recovery'}
      description={
        isSubmitted
          ? 'Your request is pending institutional superior approval'
          : 'Verify your Campus ID and registered institutional email'
      }
      leftExtra={
        <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
          <Mail className="w-4 h-4 text-primary" />
          <span>Institutional Credential Recovery</span>
          <Mail className="w-4 h-4 text-primary" />
        </div>
      }
      footerNote={
        <span>
          Remember your password?{' '}
          <Link to="/login" className="text-primary hover:underline font-semibold">
            Sign in
          </Link>
        </span>
      }
    >
      {isSubmitted ? (
        <div className="text-center py-4 space-y-4">
          <div className="inline-flex items-center justify-center">
            <div className="bg-success/15 p-4 rounded-full">
              <CheckCircle className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              If your Campus ID and registered email match an active account, your recovery request has been forwarded to your institutional superior for review:
            </p>
            <div className="p-3 rounded-lg bg-muted/60 text-xs font-mono space-y-1 text-left border border-border">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Campus ID:</span>
                <span className="font-bold text-foreground">{submittedCampusId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email:</span>
                <span className="font-bold text-foreground">{submittedEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Workflow:</span>
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  Pending Superior Approval
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed pt-1">
              In accordance with CampusOne security governance, password reset links are issued only after authorization by your designated superior.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setIsSubmitted(false);
                setCampusId('');
                setEmail('');
                setReason('');
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Submit Another Request
            </Button>
            <Button className="w-full" onClick={() => navigate('/login')}>
              Back to Sign In
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="campusId" className="text-xs font-semibold uppercase tracking-wider">
              Campus ID (COID) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="campusId"
              type="text"
              placeholder="e.g. COID1001"
              value={campusId}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCampusId(e.target.value)}
              className="h-10 font-mono"
              autoComplete="username"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Your canonical CampusOne identity (e.g. COID1001, COID3001)
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider">
              Registered Institutional Email <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="name@campus.edu"
                value={email}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                className="h-10 pl-9"
                autoComplete="email"
                required
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Must match the official email associated with this Campus ID
            </p>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="reason"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Reason for Recovery (Optional)
            </Label>
            <Input
              id="reason"
              type="text"
              placeholder="e.g. Forgotten password, locked account"
              value={reason}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReason(e.target.value)}
              className="h-10 text-xs"
            />
          </div>

          {error && (
            <div
              className={cn(
                'p-3 rounded-lg text-xs font-medium flex items-start gap-2.5 leading-relaxed border',
                unconfiguredEmail
                  ? 'bg-warning/10 text-amber-700 dark:text-amber-400 border-warning/30'
                  : 'bg-destructive/10 text-destructive border-destructive/20'
              )}
              role="alert"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span>{error}</span>
                {unconfiguredEmail && (
                  <p className="mt-1 text-[11px] opacity-90">
                    Direct outbound email is not configured. Your institutional superior will approve your request and provide reset authorization directly in-app.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 h-11"
              onClick={() => navigate('/login')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <Button type="submit" className="flex-1 h-11 text-sm font-bold" disabled={isLoading}>
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" className="text-current" />
                  Submitting...
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  Submit Request <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
