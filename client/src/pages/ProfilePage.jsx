import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteMe, updateMe } from '../api/users';
import SkillsEditor from '../components/profile/SkillsEditor';
import Avatar from '../components/ui/Avatar';
import FormField from '../components/ui/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { BRANCHES, YEARS } from '../utils/constants';
import { getApiError, getFieldErrors, isHttpUrl, validateRollNumber } from '../utils/validation';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user.name,
    rollNumber: user.rollNumber,
    branch: user.branch,
    year: String(user.year),
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteForm, setDeleteForm] = useState({ password: '', confirm: '' });
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setFormError('');
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Enter your full name';
    const rollError = validateRollNumber(form.rollNumber);
    if (rollError) nextErrors.rollNumber = rollError;
    if (!BRANCHES.includes(form.branch)) nextErrors.branch = 'Select your branch';
    if (!YEARS.includes(Number(form.year))) nextErrors.year = 'Select your current year';
    if (form.bio.trim().length > 500) nextErrors.bio = 'Bio must be 500 characters or fewer';
    const avatarUrl = form.avatarUrl.trim();
    if (avatarUrl && !isHttpUrl(avatarUrl)) {
      nextErrors.avatarUrl = 'Avatar URL must start with http:// or https://';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const updated = await updateMe({
        name: form.name.trim(),
        rollNumber: form.rollNumber.trim(),
        branch: form.branch,
        year: Number(form.year),
        bio: form.bio.trim(),
        avatarUrl: avatarUrl || null,
      });
      updateUser(updated);
      setForm({
        name: updated.name,
        rollNumber: updated.rollNumber,
        branch: updated.branch,
        year: String(updated.year),
        bio: updated.bio || '',
        avatarUrl: updated.avatarUrl || '',
      });
      showToast('Profile saved.');
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors((current) => ({ ...current, ...fieldErrors }));
      }
      setFormError(getApiError(error, 'Could not save your profile. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (event) => {
    event.preventDefault();
    if (!deleteForm.password) {
      setDeleteError('Enter your password to confirm.');
      return;
    }
    if (deleteForm.confirm !== 'DELETE') {
      setDeleteError('Type DELETE exactly to confirm account deletion.');
      return;
    }

    setDeleting(true);
    setDeleteError('');
    try {
      await deleteMe({ password: deleteForm.password, confirm: deleteForm.confirm });
      updateUser(null);
      showToast('Your account was deleted and anonymized.');
      navigate('/login', { replace: true });
    } catch (error) {
      setDeleteError(getApiError(error, 'Could not delete your account. Please try again.'));
    } finally {
      setDeleting(false);
    }
  };

  const avatarPreview =
    form.avatarUrl.trim() && isHttpUrl(form.avatarUrl.trim()) ? form.avatarUrl.trim() : null;

  return (
    <div className="ss-enter space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">Your profile</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Your swap board details
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Your email and roll number stay private. Everything else helps classmates decide who to
            swap with.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start rounded-full border border-line bg-surface px-3 py-2 sm:self-auto">
          <Avatar name={form.name || user.name} src={avatarPreview} size="sm" />
          <div className="text-xs leading-tight">
            <p className="max-w-[10rem] truncate font-semibold">{form.name || user.name}</p>
            <p className="text-muted">Trust score {Math.round(user.trustScore)}</p>
          </div>
        </div>
      </header>

      <section className="ss-card p-6">
        <div>
          <h2 className="font-display text-2xl font-semibold">Profile</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Update how you appear on the swap board. Private fields are marked.
          </p>
        </div>

        <form onSubmit={handleProfileSubmit} noValidate className="mt-5 space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {formError}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Full name" htmlFor="profile-name" error={errors.name}>
              <input
                id="profile-name"
                name="name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                className="ss-input"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'profile-name-error' : undefined}
              />
            </FormField>

            <FormField
              label="Roll number (private)"
              htmlFor="profile-roll"
              error={errors.rollNumber}
              hint="Only you can see this."
            >
              <input
                id="profile-roll"
                name="rollNumber"
                type="text"
                value={form.rollNumber}
                onChange={handleChange}
                className="ss-input"
                aria-invalid={Boolean(errors.rollNumber)}
                aria-describedby={errors.rollNumber ? 'profile-roll-error' : 'profile-roll-hint'}
              />
            </FormField>

            <FormField
              label="College email (private)"
              htmlFor="profile-email"
              hint="Used for sign-in and verification. Never shown to other students."
            >
              <input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                className="ss-input opacity-70"
              />
            </FormField>

            <FormField label="Avatar URL" htmlFor="profile-avatar" error={errors.avatarUrl}>
              <input
                id="profile-avatar"
                name="avatarUrl"
                type="url"
                value={form.avatarUrl}
                onChange={handleChange}
                className="ss-input"
                placeholder="https://… (leave blank for initials)"
                aria-invalid={Boolean(errors.avatarUrl)}
                aria-describedby={errors.avatarUrl ? 'profile-avatar-error' : undefined}
              />
            </FormField>

            <FormField label="Branch" htmlFor="profile-branch" error={errors.branch}>
              <select
                id="profile-branch"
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

            <FormField label="Year" htmlFor="profile-year" error={errors.year}>
              <select
                id="profile-year"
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

          <FormField
            label="Bio"
            htmlFor="profile-bio"
            error={errors.bio}
            hint={`${form.bio.length}/500 characters. A short bio of 20+ characters adds to your trust score.`}
          >
            <textarea
              id="profile-bio"
              name="bio"
              value={form.bio}
              onChange={handleChange}
              maxLength={500}
              className="ss-textarea"
              placeholder="What do you like building, teaching, or learning?"
              aria-invalid={Boolean(errors.bio)}
              aria-describedby={errors.bio ? 'profile-bio-error' : 'profile-bio-hint'}
            />
          </FormField>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button type="submit" disabled={saving} className="ss-btn-primary">
              {saving && <Spinner />}
              {saving ? 'Saving profile…' : 'Save profile'}
            </button>
            <p className="text-xs text-muted">Skills and proof links save separately below.</p>
          </div>
        </form>
      </section>

      <SkillsEditor user={user} onUserChange={updateUser} />

      <section className="ss-card border-danger/30 p-6">
        <h2 className="font-display text-2xl font-semibold text-danger">Danger zone</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Deleting your account anonymizes your profile, removes your skills, and signs out every
          session. Your name in existing reviews and messages will show as “Deleted member”.
        </p>

        <details className="mt-4 rounded-ticket border border-danger/30 bg-danger/5 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-danger">
            Delete my account
          </summary>

          <form onSubmit={handleDelete} noValidate className="mt-4 space-y-4">
            {deleteError && (
              <div
                role="alert"
                className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                {deleteError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Confirm your password" htmlFor="delete-password">
                <input
                  id="delete-password"
                  type="password"
                  autoComplete="current-password"
                  value={deleteForm.password}
                  onChange={(event) => {
                    setDeleteForm((current) => ({ ...current, password: event.target.value }));
                    setDeleteError('');
                  }}
                  className="ss-input"
                  placeholder="Your current password"
                />
              </FormField>

              <FormField label="Type DELETE to confirm" htmlFor="delete-confirm">
                <input
                  id="delete-confirm"
                  type="text"
                  autoComplete="off"
                  value={deleteForm.confirm}
                  onChange={(event) => {
                    setDeleteForm((current) => ({ ...current, confirm: event.target.value }));
                    setDeleteError('');
                  }}
                  className="ss-input"
                  placeholder="DELETE"
                />
              </FormField>
            </div>

            <button type="submit" disabled={deleting} className="ss-btn-danger">
              {deleting && <Spinner />}
              {deleting ? 'Deleting account…' : 'Delete my account'}
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}
