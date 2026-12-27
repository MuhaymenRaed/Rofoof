export default function ProfileLoading() {
  return (
    <div className="mx-auto grid max-w-4xl animate-pulse gap-5 px-4 py-8 sm:px-6 lg:grid-cols-[19rem_1fr] lg:items-start">
      <div className="space-y-5">
        <div className="h-52 rounded-3xl bg-surface-2" />
        <div className="h-36 rounded-2xl border border-line-2 bg-surface" />
      </div>
      <div className="space-y-5">
        <div className="h-24 rounded-2xl border border-line-2 bg-surface" />
        <div className="h-44 rounded-2xl border border-line-2 bg-surface" />
        <div className="h-52 rounded-2xl border border-line-2 bg-surface" />
      </div>
    </div>
  );
}
