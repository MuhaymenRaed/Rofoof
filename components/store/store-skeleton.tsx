/** The store, and a section's page, while their products are on the way: the
 *  same banner, rows and grid, so nothing jumps when they arrive. */
export function StoreSkeleton({ search = true }: { search?: boolean }) {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-6 sm:px-6">
      <div className="flex min-h-[13.75rem] items-end overflow-hidden rounded-[1.75rem] border border-line-2 bg-surface sm:min-h-[18.75rem]">
        <span className="h-3 w-full bg-surface-3" />
      </div>
      {search && (
        <div className="mt-5 flex gap-2.5">
          <div className="h-11 flex-1 rounded-full bg-surface-2" />
          <div className="h-11 w-24 rounded-full bg-surface-2" />
        </div>
      )}
      {(search ? [0, 1] : [0]).map((row) => (
        <div key={row} className="mt-5 flex gap-2 overflow-hidden">
          {[16, 24, 20, 28, 24, 20].map((w, i) => (
            <div key={i} className="h-10 shrink-0 rounded-full bg-surface-2" style={{ width: `${w / 4}rem` }} />
          ))}
        </div>
      ))}
      <div className={`mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 ${search ? "xl:grid-cols-4" : "lg:grid-cols-4"}`}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-line-2 bg-surface">
            <div className="aspect-square bg-surface-2" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-3/4 rounded bg-surface-2" />
              <div className="h-3 w-1/2 rounded bg-surface-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
