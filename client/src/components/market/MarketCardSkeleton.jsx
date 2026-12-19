export default function MarketCardSkeleton() {
  return (
    <div className="ss-card animate-pulse p-5 motion-reduce:animate-none" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-line/70" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 rounded-full bg-line/70" />
          <div className="h-3 w-1/3 rounded-full bg-line/50" />
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-6 w-20 rounded-full bg-line/60" />
        <div className="h-6 w-24 rounded-full bg-line/50" />
      </div>
      <div className="mt-3 space-y-2">
        <div className="h-3 w-full rounded-full bg-line/50" />
        <div className="h-3 w-4/5 rounded-full bg-line/50" />
      </div>
      <div className="mt-5 space-y-2">
        <div className="h-12 rounded-ticket bg-line/40" />
        <div className="h-12 rounded-ticket bg-line/40" />
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
        <div className="h-3 w-24 rounded-full bg-line/50" />
        <div className="h-8 w-24 rounded-full bg-line/70" />
      </div>
    </div>
  );
}
