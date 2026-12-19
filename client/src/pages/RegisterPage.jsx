import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { BRANCHES, YEARS } from '../utils/constants';
import {
  getApiError,
  getFieldErrors,
  validateEmail,
  validatePassword,
  validateRollNumber,
} from '../utils/validation';

const INITIAL_FORM = {
  name: '',
  email: '',
  password: '',
  rollNumber: '',
  branch: 'CSE-DS',
  year: '3',
};

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Enter your full name';
    const emailError = validateEmail(form.email);
    if (emailError) nextErrors.email = emailError;
    const passwordError = validatePassword(form.password);
    if (passwordError) nextErrors.password = passwordError;
    const rollError = validateRollNumber(form.rollNumber);
    if (rollError) nextErrors.rollNumber = rollError;
    if (!BRANCHES.includes(form.branch)) nextErrors.branch = 'Select your branch';
    if (!YEARS.includes(Number(form.year))) nextErrors.year = 'Select your current year';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const email = form.email.trim().toLowerCase();
      await register({
        name: form.name.trim(),
        email,
        password: form.password,
        rollNumber: form.rollNumber.trim(),
        branch: form.branch,
        year: Number(form.year),
      });
      showToast('Account created. Check your email for the 6-digit code.');
      navigate(`/verify-otp?email=${encodeURIComponent(email)}`);
    } catch (error) {
      const code = error?.response?.data?.error?.code;
      const fieldErrors = getFieldErrors(error);

      if (Object.keys(fieldErrors).length > 0) {
        setErrors((current) => ({ ...current, ...fieldErrors }));
      }
      if (code === 'INVALID_EMAIL_DOMAIN') {
        setErrors((current) => ({
          ...current,
          email: 'Use your college email address (for example, you@abes.ac.in).',
        }));
      } else if (code === 'EMAIL_IN_USE') {
        setErrors((current) => ({ ...current, email: 'This email is already registered.' }));
      } else if (code === 'ROLL_NUMBER_IN_USE') {
        setErrors((current) => ({
          ...current,
          rollNumber: 'This roll number is already registered.',
        }));
      } else if (Object.keys(fieldErrors).length === 0) {
        setFormError(getApiError(error, 'Could not create your account. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Join the swap board"
      subtitle="Use your college email, verify it with a one-time code, and start listing what you can teach."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {formError}
          </div>
        )}

        <FormField label="Full name" htmlFor="register-name" error={errors.name}>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            className="ss-input"
            placeholder="Aarav Sharma"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
          />
        </FormField>

        <FormField
          label="College email"
          htmlFor="register-email"
          error={errors.email}
          hint="Use your college address, for example you@abes.ac.in."
        >
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            className="ss-input"
            placeholder="you@abes.ac.in"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : 'register-email-hint'}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="register-password"
          error={errors.password}
          hint="At least 8 characters with upper, lower, number, and special character."
        >
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            className="ss-input"
            placeholder="Create a strong password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? 'register-password-error' : 'register-password-hint'
            }
          />
        </FormField>

        <FormField label="Roll number" htmlFor="register-roll" error={errors.rollNumber}>
          <input
            id="register-roll"
            name="rollNumber"
            type="text"
            autoComplete="off"
            value={form.rollNumber}
            onChange={handleChange}
            className="ss-input"
            placeholder="23CSDS1001"
            aria-invalid={Boolean(errors.rollNumber)}
            aria-describedby={errors.rollNumber ? 'register-roll-error' : undefined}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Branch" htmlFor="register-branch" error={errors.branch}>
            <select
              id="register-branch"
              name="branch"
              value={form.branch}
              onChange={handleChange}
              className="ss-select"
              aria-invalid={Boolean(errors.branch)}
            >
              {BRANCHES.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Year" htmlFor="register-year" error={errors.year}>
            <select
              id="register-year"
              name="year"
              value={form.year}
              onChange={handleChange}
              className="ss-select"
              aria-invalid={Boolean(errors.year)}
            >
              {YEARS.map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <button type="submit" disabled={submitting} className="ss-btn-primary w-full">
          {submitting && <Spinner />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="ss-link">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
