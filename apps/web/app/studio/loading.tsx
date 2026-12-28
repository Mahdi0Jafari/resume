// Shown the moment someone navigates here, while the server fetches projects.
export default function StudioLoading() {
  return (
    <main className="bento-grid relative" role="status" aria-label="Loading">
      {['md:col-span-4', 'md:col-span-3', 'md:col-span-1', 'md:col-span-2', 'md:col-span-2'].map(
        (span, i) => (
          <div
            key={i}
            className={`h-48 animate-pulse rounded-2xl bg-current opacity-[0.06] motion-reduce:animate-none ${span}`}
          />
        )
      )}
    </main>
  )
}
