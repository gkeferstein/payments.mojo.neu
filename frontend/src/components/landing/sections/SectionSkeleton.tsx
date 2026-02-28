'use client';

export function SectionSkeleton() {
  return (
    <div className="animate-pulse py-20 px-4 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-5xl">
        <div className="h-12 bg-slate-200 rounded-lg w-3/4 mx-auto mb-8" />
        <div className="grid md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-slate-100 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
