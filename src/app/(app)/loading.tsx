/** Ditampilkan instan saat berpindah halaman (RSC streaming) selagi data dari DB dimuat. */
export default function Loading() {
  return (
    <div role="status" aria-label="Memuat…" className="space-y-5">
      <span className="sr-only">Memuat…</span>
      <div className="h-9 w-48 animate-pulse rounded-xl bg-night/10" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl border-2 border-night/10 bg-night/5" />)}
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl border-2 border-dashed border-night/15 bg-night/5" />)}
      </div>
    </div>
  );
}
