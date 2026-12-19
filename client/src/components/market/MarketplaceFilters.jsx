import { BRANCHES, SKILL_LEVELS, YEARS } from '../../utils/constants';
import { SearchIcon } from '../ui/Icons';

export default function MarketplaceFilters({ filters, skills, onFilterChange, onReset }) {
  return (
    <section className="ss-card p-5" aria-label="Marketplace filters">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <label htmlFor="market-search" className="sr-only">
          Search students and skills
        </label>
        <input
          id="market-search"
          type="search"
          value={filters.q}
          onChange={(event) => onFilterChange('q', event.target.value)}
          placeholder="Search skills, names, or bios"
          className="ss-input pl-10"
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <label htmlFor="market-skill" className="ss-label text-xs">
            Skill
          </label>
          <select
            id="market-skill"
            value={filters.skill}
            onChange={(event) => onFilterChange('skill', event.target.value)}
            className="ss-select"
          >
            <option value="">All skills</option>
            {skills.map((skill) => (
              <option key={skill.id} value={skill.slug}>
                {skill.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="market-branch" className="ss-label text-xs">
            Branch
          </label>
          <select
            id="market-branch"
            value={filters.branch}
            onChange={(event) => onFilterChange('branch', event.target.value)}
            className="ss-select"
          >
            <option value="">All branches</option>
            {BRANCHES.map((branch) => (
              <option key={branch} value={branch}>
                {branch}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="market-year" className="ss-label text-xs">
            Year
          </label>
          <select
            id="market-year"
            value={filters.year}
            onChange={(event) => onFilterChange('year', event.target.value)}
            className="ss-select"
          >
            <option value="">Any year</option>
            {YEARS.map((year) => (
              <option key={year} value={year}>
                Year {year}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="market-level" className="ss-label text-xs">
            Level
          </label>
          <select
            id="market-level"
            value={filters.level}
            onChange={(event) => onFilterChange('level', event.target.value)}
            className="ss-select"
          >
            <option value="">Any level</option>
            {SKILL_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="market-sort" className="ss-label text-xs">
            Sort by
          </label>
          <select
            id="market-sort"
            value={filters.sort}
            onChange={(event) => onFilterChange('sort', event.target.value)}
            className="ss-select"
          >
            <option value="trust">Trust score</option>
            <option value="rating">Rating</option>
            <option value="newest">Newest members</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <label className="inline-flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(event) => onFilterChange('verifiedOnly', event.target.checked)}
            className="h-4 w-4 rounded border-line accent-cobalt"
          />
          Community Verified only
        </label>
        <button type="button" onClick={onReset} className="ss-btn-ghost">
          Clear filters
        </button>
      </div>
    </section>
  );
}
