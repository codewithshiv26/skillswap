import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getApiError, validateEmail } from '../utils/validation';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    email: searchParams.get('email') || '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/app';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setFormError('');
    setNeedsVerification(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const emailError = validateEmail(form.email);
    if (emailError) nextErrors.email = emailError;
    if (!form.password) nextErrors.password = 'Password is required';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError('');
    setNeedsVerification(false);

    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      showToast(`Welcome back, ${user.name.split(' ')[0]}.`);
      navigate(from, { replace: true });
    } catch (error) {
      const apiError = error?.response?.data?.error;
      if (apiError?.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
        setFormError(apiError.message);
      } else {
        setFormError(getApiError(error, 'Could not sign in. Check your details and try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to check your swap board and keep your skills fresh."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            <p>{formError}</p>
            {needsVerification && (
              <Link
                to={`/verify-otp?email=${encodeURIComponent(form.email.trim().toLowerCase())}`}
                className="ss-link mt-2 inline-block text-sm"
              >
                Verify your email
              </Link>
            )}
          </div>
        )}

        <FormField label="College email" htmlFor="login-email" error={errors.email}>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            className="ss-input"
            placeholder="you@abes.ac.in"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
          />
        </FormField>

        <div>
          <FormField label="Password" htmlFor="login-password" error={errors.password}>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              className="ss-input"
              placeholder="Your password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
            />
          </FormField>
          <div className="mt-2 flex justify-end">
            <Link to="/forgot-password" className="ss-link text-xs">
              Forgot password?
            </Link>
          </div>
        </div>

        <button type="submit" disabled={submitting} className="ss-btn-primary w-full">
          {submitting && <Spinner />}
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        New to SkillSwap?{' '}
        <Link to="/register" className="ss-link">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
