import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getApiError, getFieldErrors, validateEmail } from '../utils/validation';

export default function VerifyOtpPage() {
  const { verifyOtp, resendOtp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [otp, setOtp] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;
    if (!/^\d{6}$/.test(otp)) nextErrors.otp = 'Enter the 6-digit verification code';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      await verifyOtp({ email: email.trim().toLowerCase(), otp });
      showToast('Email verified. Welcome to SkillSwap.');
      navigate('/app', { replace: true });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors((current) => ({ ...current, ...fieldErrors }));
      }
      setFormError(getApiError(error, 'Could not verify that code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setErrors((current) => ({ ...current, email: emailError }));
      return;
    }

    setResending(true);
    setFormError('');
    try {
      await resendOtp(email.trim().toLowerCase());
      setOtp('');
      showToast('If that account needs verification, a new code is on its way.');
    } catch (error) {
      setFormError(getApiError(error, 'Could not resend the code. Please try again shortly.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Check your college inbox"
      subtitle="Enter the 6-digit code we sent you. It expires in 10 minutes and can be tried up to 5 times."
    >
      <form onSubmit={handleVerify} noValidate className="space-y-5">
        {import.meta.env.DEV && (
          <p className="rounded-ticket border border-highlighter bg-highlighter/30 px-4 py-3 text-xs leading-relaxed text-ink">
            Local development tip: if no SMTP is configured, the verification code is printed in the
            API server console.
          </p>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {formError}
          </div>
        )}

        <FormField label="College email" htmlFor="verify-email" error={errors.email}>
          <input
            id="verify-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: '' }));
              setFormError('');
            }}
            className="ss-input"
            placeholder="you@abes.ac.in"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'verify-email-error' : undefined}
          />
        </FormField>

        <FormField label="Verification code" htmlFor="verify-otp" error={errors.otp}>
          <input
            id="verify-otp"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) => {
              setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
              setErrors((current) => ({ ...current, otp: '' }));
              setFormError('');
            }}
            className="ss-input text-center font-display text-2xl tracking-[0.4em]"
            placeholder="000000"
            aria-invalid={Boolean(errors.otp)}
            aria-describedby={errors.otp ? 'verify-otp-error' : undefined}
          />
        </FormField>

        <button type="submit" disabled={submitting} className="ss-btn-primary w-full">
          {submitting && <Spinner />}
          {submitting ? 'Verifying…' : 'Verify email'}
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="ss-btn-secondary w-full"
        >
          {resending && <Spinner />}
          {resending ? 'Sending a new code…' : 'Resend code'}
        </button>
      </form>

      <div className="mt-7 flex flex-col items-center gap-2 text-sm text-muted">
        <Link to="/register" className="ss-link">
          Use a different email
        </Link>
        <Link to="/login" className="ss-link">
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
