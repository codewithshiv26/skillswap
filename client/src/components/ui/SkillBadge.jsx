const BADGE_STYLES = {
  'Self-declared': 'border-line bg-canvas text-muted',
  'Proof added': 'border-cobalt/30 bg-cobalt/10 text-cobalt',
  'Community Verified': 'border-teal/40 bg-teal/10 text-teal',
};

export default function SkillBadge({ badge, unreviewed = false }) {
  const badgeClass = BADGE_STYLES[badge] || BADGE_STYLES['Self-declared'];

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
      >
        {badge}
      </span>
      {unreviewed && (
        <span className="inline-flex items-center rounded-full border border-highlighter bg-highlighter/50 px-2 py-0.5 text-[11px] font-semibold text-ink">
          Unreviewed
        </span>
      )}
    </span>
  );
}
