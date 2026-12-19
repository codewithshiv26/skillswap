import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { forgotPassword } from '../api/auth';
import { getApiError, validateEmail } from '../utils/validation';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const emailError = validateEmail(email);
    setError(emailError);
    if (emailError) {
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await forgotPassword(email.trim().toLowerCase());
      setSent(true);
    } catch (requestError) {
      setFormError(getApiError(requestError, 'Could not send a reset link. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your college email and we'll send a reset link if an account exists. The link expires in 15 minutes."
    >
      {sent ? (
        <div className="ss-card p-6">
          <p className="font-display text-2xl font-semibold">Check your inbox</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            If an account exists for <span className="font-medium text-ink">{email.trim()}</span>,
            we sent a password reset link. In local development without SMTP, check the API server
            console for the link.
          </p>
          <Link to="/login" className="ss-btn-primary mt-6 w-full">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {formError}
            </div>
          )}

          <FormField label="College email" htmlFor="forgot-email" error={error}>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
                setFormError('');
              }}
              className="ss-input"
              placeholder="you@abes.ac.in"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'forgot-email-error' : undefined}
            />
          </FormField>

          <button type="submit" disabled={submitting} className="ss-btn-primary w-full">
            {submitting && <Spinner />}
            {submitting ? 'Sending reset link…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="mt-7 text-center text-sm text-muted">
        Remembered it?{' '}
        <Link to="/login" className="ss-link">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
