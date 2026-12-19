import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { resetPassword } from '../api/auth';
import { useToast } from '../hooks/useToast';
import { getApiError, getFieldErrors, validatePassword } from '../utils/validation';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { showToast } = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const passwordError = validatePassword(form.password);
    if (passwordError) nextErrors.password = passwordError;
    if (form.confirm !== form.password) nextErrors.confirm = 'Passwords do not match';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await resetPassword({ token, password: form.password });
      setDone(true);
      showToast('Password updated. Sign in with your new password.');
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors((current) => ({ ...current, ...fieldErrors }));
      }
      setFormError(getApiError(error, 'Could not reset your password. Request a new link.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout
        title="Reset link is missing"
        subtitle="This password reset link is incomplete or invalid."
      >
        <div className="ss-card p-6">
          <p className="text-sm leading-relaxed text-muted">
            Request a fresh reset link from the forgot password page.
          </p>
          <Link to="/forgot-password" className="ss-btn-primary mt-6 w-full">
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Use at least 8 characters with upper, lower, number, and special character."
    >
      {done ? (
        <div className="ss-card p-6">
          <p className="font-display text-2xl font-semibold">Password updated</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your old sessions were signed out. Sign in with your new password to continue.
          </p>
          <Link to="/login" className="ss-btn-primary mt-6 w-full">
            Sign in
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

          <FormField label="New password" htmlFor="reset-password" error={errors.password}>
            <input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              className="ss-input"
              placeholder="Create a strong password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'reset-password-error' : undefined}
            />
          </FormField>

          <FormField label="Confirm new password" htmlFor="reset-confirm" error={errors.confirm}>
            <input
              id="reset-confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={handleChange}
              className="ss-input"
              placeholder="Repeat your new password"
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={errors.confirm ? 'reset-confirm-error' : undefined}
            />
          </FormField>

          <button type="submit" disabled={submitting} className="ss-btn-primary w-full">
            {submitting && <Spinner />}
            {submitting ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}

      <p className="mt-7 text-center text-sm text-muted">
        <Link to="/login" className="ss-link">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
