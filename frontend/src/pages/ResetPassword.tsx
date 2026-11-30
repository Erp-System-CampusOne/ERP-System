import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Eye, EyeOff, CheckCircle, ArrowRight, ShieldAlert } from 'lucide-react';

import { verifyResetToken, resetPasswordWithToken } from '@/api/apiCall';
import { extractApiErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { AuthShell } from '@/components/shared/AuthShell';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');

  const token = searchParams.get('token');
  const [isValidatingToken, setIsValidatingToken] = useState(!!token);
  const [tokenError, setTokenError] = useState('');

  useEffect(() => {
    if (!token) return;

    let mounted = true;
    (async () => {
      try {
        const res = await verifyResetToken({ token });
        if (!res.valid && mounted) {
          setTokenError(res.message || 'This password reset link is invalid or has expired.');
        }
      } catch (err: unknown) {
        if (!mounted) return;
        setTokenError(
          extractApiErrorMessage(err, 'This password reset link is invalid or has expired.')
        );
      } finally {
        if (mounted) setIsValidatingToken(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Missing recovery token. Please request a new link.');
      return;
    }

    if (!password.trim()) {
      setError('Please enter a new password');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (!confirmPassword.trim()) {
      setError('Please confirm your password');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPasswordWithToken({ token, password });
      if (res && res.success) {
        setIsSuccess(true);
      } else {
        setError(res?.message || 'Password reset could not be completed.');
      }
    } catch (err: unknown) {
      setError(
        extractApiErrorMessage(
          err,
          'Password reset failed. The link may have expired or already been used.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (!token || tokenError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 bg-background">
        <Card className="w-full max-w-md border-2 shadow-lg">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto bg-destructive/10 p-3 rounded-full w-fit mb-2">
              <ShieldAlert className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle className="text-xl font-display">Invalid or Expired Reset Link</CardTitle>
            <CardDescription>
              {tokenError || 'No recovery token was found in the URL.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" onClick={() => navigate('/forgot-password')}>
              Request New Reset Link
            </Button>
            <Button variant="outline" className="w-full" onClick={() => navigate('/login')}>
              Return to Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isValidatingToken) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 bg-background">
        <Card className="w-full max-w-md border-2 shadow-lg py-8 text-center space-y-4">
          <Spinner size="lg" className="mx-auto" />
          <p className="text-sm text-muted-foreground font-medium">
            Verifying reset token securely...
          </p>
        </Card>
      </div>
    );
  }

  return (
    <AuthShell
      title={isSuccess ? 'Password Reset!' : 'Reset Password'}
      description={
        isSuccess
          ? 'Your password has been successfully reset'
          : 'Enter a new password for your account'
      }
      leftExtra={
        <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
          <Lock className="w-4 h-4 text-primary" />
          <span>Reset Your Password</span>
          <Lock className="w-4 h-4 text-primary" />
        </div>
      }
    >
      {isSuccess ? (
        <div className="text-center py-6 space-y-4">
          <div className="inline-flex items-center justify-center">
            <div className="bg-success/15 p-4 rounded-full">
              <CheckCircle className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            You can now sign in with your new password
          </p>
          <Button className="w-full mt-4" onClick={() => navigate('/login')}>
            Sign In Now
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-semibold">
              New Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter new password"
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                className="h-11 pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">Must be at least 8 characters</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-sm font-semibold">
              Confirm Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setConfirmPassword(e.target.value)
                }
                className="h-11 pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1 h-12"
              onClick={() => navigate('/login')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button type="submit" className="flex-1 h-12 text-base font-bold" disabled={isLoading}>
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" className="text-current" />
                  Resetting...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Reset Password <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
