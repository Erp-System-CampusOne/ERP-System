import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, KeyRound, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthShell } from '@/components/shared/AuthShell';

export default function VerifyEmail() {
  const navigate = useNavigate();

  return (
    <AuthShell
      title="Account Provisioning Notice"
      description="Direct email self-verification is not required"
      brandSubtitle="Institutional Academic Command Center"
      leftExtra={
        <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <span>Managed Institutional Provisioning</span>
          <ShieldCheck className="w-4 h-4 text-primary" />
        </div>
      }
      footerNote="Need an account or help with your credentials? Contact your Department Office or Systems Administrator."
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-border/80 bg-muted/40 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="text-sm leading-relaxed text-foreground/90 space-y-2">
              <p>
                In accordance with CampusOne institutional security policy, student and staff accounts are
                <strong> directly provisioned and verified</strong> by your department HOD or campus administrator.
              </p>
              <p className="text-xs text-muted-foreground">
                Public self-registration and unauthenticated OTP verification are disabled. If you have been issued a Campus ID (e.g.{' '}
                <span className="font-mono font-semibold">COID1001</span>), you can sign in directly or recover your password if forgotten.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <Button type="button" className="w-full h-11 text-base font-medium" onClick={() => navigate('/login')}>
            Go to Sign In
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full h-11"
            onClick={() => navigate('/forgot-password')}
          >
            <KeyRound className="w-4 h-4 mr-2" />
            Forgot Password / Reset
          </Button>
        </div>

        <div className="pt-2 border-t text-center">
          <Link
            to="/login"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground font-medium"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Login
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
