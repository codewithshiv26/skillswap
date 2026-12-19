import { useState } from 'react';
import { replaceNeededSkills, replaceOfferedSkills } from '../../api/users';
import { useToast } from '../../hooks/useToast';
import { SKILL_LEVELS } from '../../utils/constants';
import { getApiError, isHttpUrl } from '../../utils/validation';
import SkillAutocomplete from '../market/SkillAutocomplete';
import SkillBadge from '../ui/SkillBadge';
import Spinner from '../ui/Spinner';
import { PlusIcon, TrashIcon } from '../ui/Icons';

function offeredPayload(skills) {
  return skills.map((entry) => ({
    skillId: entry.skillId,
    name: entry.name,
    level: entry.level,
    proofLinks: (entry.proofLinks || []).map((link) => ({
      label: link.label || '',
      url: link.url,
    })),
  }));
}

function neededPayload(skills) {
  return skills.map((entry) => ({
    skillId: entry.skillId,
    name: entry.name,
  }));
}

export default function SkillsEditor({ user, onUserChange }) {
  const { showToast } = useToast();
  const [offeredDraft, setOfferedDraft] = useState({
    name: '',
    level: 'Beginner',
    proofLabel: '',
    proofUrl: '',
  });
  const [neededName, setNeededName] = useState('');
  const [offeredError, setOfferedError] = useState('');
  const [neededError, setNeededError] = useState('');
  const [pending, setPending] = useState('');

  const handleAddOffered = async (event) => {
    event.preventDefault();
    const name = offeredDraft.name.trim();
    if (!name) {
      setOfferedError('Enter a skill name first.');
      return;
    }
    const proofUrl = offeredDraft.proofUrl.trim();
    if (proofUrl && !isHttpUrl(proofUrl)) {
      setOfferedError('Proof link must be a valid http:// or https:// URL.');
      return;
    }

    setOfferedError('');
    setPending('offered');
    try {
      const next = [
        ...offeredPayload(user.skillsOffered),
        {
          name,
          level: offeredDraft.level,
          proofLinks: proofUrl ? [{ label: offeredDraft.proofLabel.trim(), url: proofUrl }] : [],
        },
      ];
      const updated = await replaceOfferedSkills(next);
      onUserChange(updated);
      setOfferedDraft({ name: '', level: 'Beginner', proofLabel: '', proofUrl: '' });
      showToast(`${name} added to your offered skills.`);
    } catch (error) {
      setOfferedError(getApiError(error, 'Could not save that skill. Please try again.'));
    } finally {
      setPending('');
    }
  };

  const handleRemoveOffered = async (slug) => {
    setOfferedError('');
    setPending('offered');
    try {
      const next = offeredPayload(user.skillsOffered.filter((entry) => entry.slug !== slug));
      const updated = await replaceOfferedSkills(next);
      onUserChange(updated);
      showToast('Skill removed from your offered list.');
    } catch (error) {
      showToast(getApiError(error, 'Could not remove that skill.'), 'error');
    } finally {
      setPending('');
    }
  };

  const handleAddNeeded = async (event) => {
    event.preventDefault();
    const name = neededName.trim();
    if (!name) {
      setNeededError('Enter a skill you want to learn.');
      return;
    }

    setNeededError('');
    setPending('needed');
    try {
      const next = [...neededPayload(user.skillsNeeded), { name }];
      const updated = await replaceNeededSkills(next);
      onUserChange(updated);
      setNeededName('');
      showToast(`${name} added to your learning list.`);
    } catch (error) {
      setNeededError(getApiError(error, 'Could not save that skill. Please try again.'));
    } finally {
      setPending('');
    }
  };

  const handleRemoveNeeded = async (slug) => {
    setNeededError('');
    setPending('needed');
    try {
      const next = neededPayload(user.skillsNeeded.filter((entry) => entry.slug !== slug));
      const updated = await replaceNeededSkills(next);
      onUserChange(updated);
      showToast('Skill removed from your learning list.');
    } catch (error) {
      showToast(getApiError(error, 'Could not remove that skill.'), 'error');
    } finally {
      setPending('');
    }
  };

  const offeredBusy = pending === 'offered';
  const neededBusy = pending === 'needed';

  return (
    <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
      <section className="ss-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Skills you can teach</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Add a level and proof links to move from Self-declared toward Proof added.
            </p>
          </div>
          <span className="rounded-full bg-highlighter px-3 py-1 text-xs font-semibold text-ink">
            {user.skillsOffered.length}/10
          </span>
        </div>

        {user.skillsOffered.length === 0 ? (
          <p className="mt-5 rounded-ticket border border-dashed border-line bg-canvas/60 px-4 py-5 text-sm text-muted">
            No offered skills yet. Add one below so classmates know what you can teach.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {user.skillsOffered.map((entry) => (
              <li key={entry.slug} className="rounded-ticket border border-line bg-canvas p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-semibold">{entry.name}</p>
                      <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                        {entry.level}
                      </span>
                    </div>
                    <div className="mt-2">
                      <SkillBadge badge={entry.badge} unreviewed={entry.unreviewed} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOffered(entry.slug)}
                    disabled={offeredBusy}
                    className="ss-icon-btn h-8 w-8"
                    aria-label={`Remove ${entry.name}`}
                    title={`Remove ${entry.name}`}
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                  </button>
                </div>

                {entry.proofLinks.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {entry.proofLinks.map((link) => (
                      <li key={link.url} className="text-xs">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="ss-link break-all"
                        >
                          {link.label || link.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={handleAddOffered}
          noValidate
          className="mt-5 grid gap-3 rounded-ticket border border-dashed border-line bg-canvas/60 p-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="offered-skill-name" className="ss-label text-xs">
              Skill name
            </label>
            <SkillAutocomplete
              id="offered-skill-name"
              value={offeredDraft.name}
              onChange={(value) => {
                setOfferedDraft((current) => ({ ...current, name: value }));
                setOfferedError('');
              }}
              placeholder="e.g. React"
              disabled={offeredBusy}
            />
          </div>
          <div>
            <label htmlFor="offered-skill-level" className="ss-label text-xs">
              Level
            </label>
            <select
              id="offered-skill-level"
              value={offeredDraft.level}
              onChange={(event) =>
                setOfferedDraft((current) => ({ ...current, level: event.target.value }))
              }
              className="ss-select"
              disabled={offeredBusy}
            >
              {SKILL_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="offered-proof-label" className="ss-label text-xs">
              Proof label <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="offered-proof-label"
              value={offeredDraft.proofLabel}
              onChange={(event) =>
                setOfferedDraft((current) => ({ ...current, proofLabel: event.target.value }))
              }
              className="ss-input"
              placeholder="GitHub repo"
              disabled={offeredBusy}
            />
          </div>
          <div>
            <label htmlFor="offered-proof-url" className="ss-label text-xs">
              Proof link <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="offered-proof-url"
              type="url"
              value={offeredDraft.proofUrl}
              onChange={(event) => {
                setOfferedDraft((current) => ({ ...current, proofUrl: event.target.value }));
                setOfferedError('');
              }}
              className="ss-input"
              placeholder="https://github.com/you/repo"
              disabled={offeredBusy}
            />
          </div>

          {offeredError && (
            <p role="alert" className="text-xs font-medium text-danger sm:col-span-2">
              {offeredError}
            </p>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={offeredBusy}
              className="ss-btn-secondary w-full sm:w-auto"
            >
              {offeredBusy ? <Spinner /> : <PlusIcon className="h-4 w-4" />}
              {offeredBusy ? 'Saving…' : 'Add offered skill'}
            </button>
          </div>
        </form>
      </section>

      <section className="ss-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Skills you want to learn</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              These power two-way match suggestions once the marketplace opens.
            </p>
          </div>
          <span className="rounded-full bg-highlighter px-3 py-1 text-xs font-semibold text-ink">
            {user.skillsNeeded.length}/10
          </span>
        </div>

        {user.skillsNeeded.length === 0 ? (
          <p className="mt-5 rounded-ticket border border-dashed border-line bg-canvas/60 px-4 py-5 text-sm text-muted">
            No learning goals yet. Add a skill you want a classmate to teach you.
          </p>
        ) : (
          <ul className="mt-5 flex flex-wrap gap-2">
            {user.skillsNeeded.map((entry) => (
              <li
                key={entry.slug}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas py-1 pl-3 pr-1.5 text-sm"
              >
                <span>{entry.name}</span>
                {entry.unreviewed && (
                  <span className="rounded-full bg-highlighter px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                    Unreviewed
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveNeeded(entry.slug)}
                  disabled={neededBusy}
                  className="ss-icon-btn h-6 w-6 border-0 bg-transparent"
                  aria-label={`Remove ${entry.name}`}
                  title={`Remove ${entry.name}`}
                >
                  <TrashIcon className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={handleAddNeeded}
          noValidate
          className="mt-5 rounded-ticket border border-dashed border-line bg-canvas/60 p-4"
        >
          <label htmlFor="needed-skill-name" className="ss-label text-xs">
            Add a skill to learn
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <SkillAutocomplete
                id="needed-skill-name"
                value={neededName}
                onChange={(value) => {
                  setNeededName(value);
                  setNeededError('');
                }}
                placeholder="e.g. Data Structures"
                disabled={neededBusy}
              />
            </div>
            <button
              type="submit"
              disabled={neededBusy}
              className="ss-btn-secondary shrink-0 self-start sm:self-auto"
            >
              {neededBusy ? <Spinner /> : <PlusIcon className="h-4 w-4" />}
              {neededBusy ? 'Saving…' : 'Add'}
            </button>
          </div>
          {neededError && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {neededError}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
