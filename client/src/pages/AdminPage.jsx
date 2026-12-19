import { useEffect, useState } from 'react';
import {
  approveSkill,
  disableUser,
  enableUser,
  getPendingSkills,
  getReports,
  getUsers,
  rejectSkill,
  updateReport,
} from '../api/admin';
import Pagination from '../components/ui/Pagination';
import { CheckIcon, SearchIcon, ShieldIcon } from '../components/ui/Icons';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import { getApiError } from '../utils/validation';

const REPORT_STATUS_LABELS = {
  open: 'Open',
  reviewed: 'Reviewed',
  dismissed: 'Dismissed',
  actioned: 'Actioned',
};

const REPORT_STATUS_STYLES = {
  open: 'border-line bg-canvas text-muted',
  reviewed: 'border-teal/40 bg-teal/10 text-teal',
  dismissed: 'border-line bg-canvas text-muted',
  actioned: 'border-cobalt/40 bg-cobalt/10 text-cobalt',
};

function StatusPill({ status }) {
  const label = REPORT_STATUS_LABELS[status] || status;
  const style = REPORT_STATUS_STYLES[status] || REPORT_STATUS_STYLES.open;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  );
}

function ReportEditorRow({ report, onSaved }) {
  const { showToast } = useToast();
  const [status, setStatus] = useState(report.status);
  const [note, setNote] = useState(report.adminNote || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await updateReport(report.id, { status, adminNote: note.trim() });
      showToast('Report updated.');
      onSaved();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not update this report.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="ss-card p-5 space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={status} />
          <span className="text-xs font-medium uppercase tracking-wide text-muted">
            {report.category}
          </span>
        </div>
        <p className="text-sm leading-relaxed text-ink">{report.description}</p>
        <p className="text-xs text-muted">
          Reported by {report.reporter ? report.reporter.name : 'Unknown'} · about{' '}
          {report.reportedUser ? report.reportedUser.name : 'Unknown'}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Status
          <select
            className="ss-select"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {Object.keys(REPORT_STATUS_LABELS).map((value) => (
              <option key={value} value={value}>
                {REPORT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium text-ink">
          Admin note
          <input
            className="ss-input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional note for moderators"
          />
        </label>
        <button
          type="button"
          className="ss-btn-primary sm:mb-0"
          onClick={handleSave}
          disabled={saving}
        >
          Save changes
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </li>
  );
}

function ReportsPanel() {
  const [result, setResult] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getReports({ status: filter || undefined, page, limit: 10 })
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load reports.'));
          setResult({ items: [], pagination: null });
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [filter, page, reloadKey]);

  return (
    <section className="space-y-4" aria-label="Reports moderation">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <ShieldIcon className="h-5 w-5 text-cobalt" />
          Reports
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Review incoming reports and update their moderation status.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Status
          <select
            className="ss-select"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {Object.keys(REPORT_STATUS_LABELS).map((value) => (
              <option key={value} value={value}>
                {REPORT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading reports…</p>
      ) : error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : result.items.length === 0 ? (
        <p className="text-sm text-muted">No reports match this filter.</p>
      ) : (
        <ul className="space-y-4">
          {result.items.map((report) => (
            <ReportEditorRow
              key={report.id}
              report={report}
              onSaved={() => setReloadKey((k) => k + 1)}
            />
          ))}
        </ul>
      )}

      <Pagination
        page={result.pagination ? result.pagination.page : 1}
        totalPages={result.pagination ? result.pagination.totalPages : 1}
        onChange={setPage}
      />
    </section>
  );
}

function PendingSkillsPanel() {
  const { showToast } = useToast();
  const [result, setResult] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getPendingSkills({ page: 1, limit: 50 })
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load pending skills.'));
          setResult({ items: [], pagination: null });
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleApprove = async (skillId) => {
    try {
      await approveSkill(skillId);
      showToast('Skill approved.');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      showToast(getApiError(requestError, 'Could not approve this skill.'), 'error');
    }
  };

  const handleReject = async (skillId) => {
    try {
      await rejectSkill(skillId);
      showToast('Skill rejected.');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      showToast(getApiError(requestError, 'Could not reject this skill.'), 'error');
    }
  };

  return (
    <section className="space-y-4" aria-label="Pending skill moderation">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <CheckIcon className="h-5 w-5 text-cobalt" />
          Pending custom skills
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Approve skills created by students, or remove them from profiles.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading pending skills…</p>
      ) : error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : result.items.length === 0 ? (
        <p className="text-sm text-muted">No pending custom skills.</p>
      ) : (
        <ul className="space-y-3">
          {result.items.map((skill) => (
            <li
              key={skill.id}
              className="ss-card p-5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-semibold text-ink">{skill.name}</p>
                <p className="text-xs text-muted">
                  {skill.slug} · {skill.category} · by{' '}
                  {skill.createdBy ? skill.createdBy.name : 'Unknown'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="ss-btn-primary"
                  onClick={() => handleApprove(skill.id)}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="ss-btn-danger"
                  onClick={() => handleReject(skill.id)}
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function UsersPanel() {
  const { showToast } = useToast();
  const [result, setResult] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query.trim(), 300);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [disableTarget, setDisableTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getUsers({ q: debouncedQuery || undefined, page, limit: 20 })
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load users.'));
          setResult({ items: [], pagination: null });
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, page, reloadKey]);

  const handleEnable = async (userId) => {
    try {
      await enableUser(userId);
      showToast('User enabled.');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      showToast(getApiError(requestError, 'Could not enable this user.'), 'error');
    }
  };

  const handleDisable = async () => {
    if (reason.trim().length < 3) {
      setReasonError('Provide a reason of at least 3 characters.');
      return;
    }
    setReasonError('');
    try {
      await disableUser(disableTarget, reason.trim());
      showToast('User disabled.');
      setDisableTarget(null);
      setReason('');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setReasonError(getApiError(requestError, 'Could not disable this user.'));
    }
  };

  return (
    <section className="space-y-4" aria-label="User moderation">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <SearchIcon className="h-5 w-5 text-cobalt" />
          Users
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Search users, disable accounts, or re-enable disabled ones.
        </p>
      </div>

      <label className="flex max-w-sm flex-col gap-1 text-sm font-medium text-ink">
        Search
        <input
          className="ss-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, email, or roll number"
        />
      </label>

      {loading ? (
        <p className="text-sm text-muted">Loading users…</p>
      ) : error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : result.items.length === 0 ? (
        <p className="text-sm text-muted">No users match this search.</p>
      ) : (
        <ul className="space-y-3">
          {result.items.map((user) => (
            <li key={user.id} className="ss-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">{user.name}</p>
                  <p className="text-xs text-muted">
                    {user.email} · {user.branch} {user.year} · trust{' '}
                    {Math.round(user.trustScore || 0)}
                  </p>
                </div>
                {user.isDisabled ? (
                  <button
                    type="button"
                    className="ss-btn-secondary"
                    onClick={() => handleEnable(user.id)}
                  >
                    Enable
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ss-btn-danger"
                    onClick={() => {
                      setDisableTarget(user.id);
                      setReason('');
                      setReasonError('');
                    }}
                  >
                    Disable
                  </button>
                )}
              </div>
              {disableTarget === user.id && (
                <div className="flex flex-col gap-2 border-t border-line pt-3">
                  <label className="flex flex-col gap-1 text-sm font-medium text-ink">
                    Reason
                    <input
                      className="ss-input"
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="At least 3 characters"
                    />
                  </label>
                  {reasonError && (
                    <p role="alert" className="text-sm font-medium text-danger">
                      {reasonError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button type="button" className="ss-btn-danger" onClick={handleDisable}>
                      Confirm disable
                    </button>
                    <button
                      type="button"
                      className="ss-btn-ghost"
                      onClick={() => setDisableTarget(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={result.pagination ? result.pagination.page : 1}
        totalPages={result.pagination ? result.pagination.totalPages : 1}
        onChange={setPage}
      />
    </section>
  );
}

export default function AdminPage() {
  return (
    <div className="ss-enter space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">Administration</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Moderation console
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Handle reports, approve custom skills, and manage user access.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink">
          <ShieldIcon className="h-4 w-4" />
          Admin access required
        </div>
      </header>

      <ReportsPanel />
      <PendingSkillsPanel />
      <UsersPanel />
    </div>
  );
}
