"use client";

/** Reusable loading / empty / error UI primitives. */

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

export function SkeletonBlock({ className = "h-4 w-full" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse bg-(--poster-mist) ${className}`} />;
}

export function ArticleSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading article">
      <SkeletonBlock className="h-7 w-2/3" />
      <SkeletonBlock className="h-4 w-1/2" />
      <SkeletonBlock className="h-4 w-full" />
      <SkeletonBlock className="h-4 w-full" />
      <SkeletonBlock className="h-4 w-5/6" />
      <SkeletonBlock className="h-5 w-1/3" />
      <SkeletonBlock className="h-4 w-full" />
      <SkeletonBlock className="h-4 w-4/6" />
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p role="alert" className="poster-note is-problem">
      {message}
    </p>
  );
}
