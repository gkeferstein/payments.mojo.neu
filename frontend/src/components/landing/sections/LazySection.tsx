'use client';

import { Suspense, ReactNode } from 'react';

interface LazySectionProps {
  children: ReactNode;
  fallback?: ReactNode;
  className?: string;
}

const DefaultFallback = () => (
  <div className="animate-pulse">
    <div className="h-64 bg-slate-100 rounded-2xl" />
  </div>
);

export function LazySection({ children, fallback = <DefaultFallback />, className }: LazySectionProps) {
  return (
    <div className={className}>
      <Suspense fallback={fallback}>
        {children}
      </Suspense>
    </div>
  );
}
