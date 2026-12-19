function InsightList({ title, items, barClass, maxCount }) {
  return (
    <div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No skills listed yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.slug}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium text-ink">{item.name}</span>
                <span className="shrink-0 text-xs text-muted">{item.count}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/50">
                <div
                  className={`h-full rounded-full ${barClass}`}
                  style={{ width: `${Math.max(8, Math.round((item.count / maxCount) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function InsightsPanel({ insights, loading }) {
  const popular = insights?.popularSkills || [];
  const wanted = insights?.mostWantedSkills || [];
  const maxCount = Math.max(
    1,
    ...popular.map((item) => item.count),
    ...wanted.map((item) => item.count),
  );

  return (
    <section className="ss-card p-5" aria-label="Campus skill insights">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Skill pulse</h2>
        <span className="rounded-full bg-highlighter px-2.5 py-1 text-[11px] font-semibold text-ink">
          Campus
        </span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        What students are teaching and what they want to learn right now.
      </p>

      {loading ? (
        <div className="mt-5 space-y-4" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="animate-pulse motion-reduce:animate-none">
              <div className="h-3 w-2/3 rounded-full bg-line/60" />
              <div className="mt-2 h-2 w-full rounded-full bg-line/40" />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <InsightList
            title="Popular skills"
            items={popular}
            barClass="bg-cobalt"
            maxCount={maxCount}
          />
          <InsightList title="Most wanted" items={wanted} barClass="bg-riso" maxCount={maxCount} />
        </div>
      )}
    </section>
  );
}
