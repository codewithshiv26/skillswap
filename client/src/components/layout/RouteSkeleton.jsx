export default function RouteSkeleton() {
  return (
    <div
      className="min-h-screen bg-canvas px-5 py-8 text-ink sm:px-8"
      aria-busy="true"
      aria-label="Loading SkillSwap"
    >
      <div className="mx-auto max-w-6xl animate-pulse motion-reduce:animate-none">
        <div className="flex items-center justify-between">
          <div className="h-8 w-36 rounded-full bg-line/70" />
          <div className="h-9 w-24 rounded-full bg-line/70" />
        </div>
        <div className="mt-10 h-10 w-2/3 max-w-lg rounded-2xl bg-line/70" />
        <div className="mt-4 h-4 w-1/2 max-w-md rounded-full bg-line/50" />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="h-56 rounded-card border border-line bg-surface" />
          <div className="h-56 rounded-card border border-line bg-surface" />
        </div>
        <span className="sr-only">Checking your session…</span>
      </div>
    </div>
  );
}
