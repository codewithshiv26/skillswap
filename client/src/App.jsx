const skillChips = ['React', 'Data Structures', 'Figma', 'Public Speaking', 'Python'];

function App() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-canvas text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 h-72 w-72 rotate-12 rounded-[2.5rem] bg-highlighter/60 blur-2xl dark:bg-highlighter/20"
      />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between gap-4">
          <span className="font-display text-2xl font-bold tracking-tight text-ink">
            SkillSwap<span className="text-cobalt">.</span>
          </span>
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
            Phase 1 scaffold
          </span>
        </header>

        <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-highlighter px-3 py-1 text-sm font-semibold text-ink">
              ABES Engineering College · CSE-DS
            </p>
            <h1 className="max-w-3xl font-display text-5xl font-bold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
              Trade what you know for what you want to learn.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              SkillSwap is taking shape. Auth, profiles, matching, swaps, chat, and reviews arrive
              in the next phases.
            </p>
          </div>

          <aside aria-label="Swap board preview">
            <div className="rounded-card border border-line bg-surface p-6 shadow-ss">
              <p className="font-display text-lg font-semibold">Swap board preview</p>
              <p className="mt-1 text-sm text-muted">
                Design tokens are wired for light and dark mode.
              </p>

              <div className="mt-6 grid gap-3">
                <div className="rounded-ticket border border-line bg-canvas p-4">
                  <p className="text-xs font-medium text-muted">Can teach</p>
                  <p className="mt-1 font-display text-xl font-semibold">React</p>
                </div>
                <div className="rounded-ticket border border-line bg-cobalt p-4 text-white dark:text-canvas">
                  <p className="text-xs font-medium opacity-75">Wants to learn</p>
                  <p className="mt-1 font-display text-xl font-semibold">Data Structures</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {skillChips.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-muted"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </section>

        <footer className="flex flex-col gap-2 border-t border-line pt-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Peer-to-peer skill exchange</span>
          <span>Vite · React · Tailwind · Express · MongoDB</span>
        </footer>
      </div>
    </main>
  );
}

export default App;
