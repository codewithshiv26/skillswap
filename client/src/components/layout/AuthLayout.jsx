import ThemeToggle from '../ui/ThemeToggle';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden overflow-hidden bg-[#101A30] p-10 text-[#F3F6FA] lg:flex lg:flex-col lg:justify-between">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-12 h-56 w-56 rotate-12 rounded-[2.5rem] bg-highlighter/90"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-cobalt/40 blur-2xl"
          />

          <div className="relative">
            <span className="font-display text-2xl font-bold tracking-tight">
              SkillSwap<span className="text-highlighter">.</span>
            </span>
          </div>

          <div className="relative max-w-md">
            <p className="inline-flex rounded-full bg-highlighter px-3 py-1 text-sm font-semibold text-[#16213A]">
              ABES Engineering College · CSE-DS
            </p>
            <h2 className="mt-6 font-display text-5xl font-bold leading-[0.98] tracking-tight">
              Swap what you know. Learn what you don&apos;t.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#C9D4EA]">
              Teach a skill you already have. Pick up one you want. Build trust through proofs,
              completed swaps, and reviews.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-ticket border border-white/15 bg-white/5 p-4">
                <p className="text-xs font-medium text-[#9AA8C2]">Can teach</p>
                <p className="mt-1 font-display text-xl font-semibold">React</p>
              </div>
              <div className="rounded-ticket bg-[#FFD166] p-4 text-[#16213A]">
                <p className="text-xs font-medium text-[#16213A]/70">Wants to learn</p>
                <p className="mt-1 font-display text-xl font-semibold">Data Structures</p>
              </div>
            </div>
          </div>

          <p className="relative text-xs text-[#9AA8C2]">
            Peer-to-peer learning, verified by your campus email.
          </p>
        </aside>

        <main className="flex flex-col px-5 py-6 sm:px-10">
          <header className="flex items-center justify-between">
            <span className="font-display text-2xl font-bold tracking-tight lg:hidden">
              SkillSwap<span className="text-cobalt">.</span>
            </span>
            <ThemeToggle className="ml-auto" />
          </header>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </div>

          <p className="text-center text-xs text-muted lg:text-right">
            Verified campus skills · ABES Engineering College
          </p>
        </main>
      </div>
    </div>
  );
}
