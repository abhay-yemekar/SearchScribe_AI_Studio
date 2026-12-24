"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAllowance } from "@/lib/api/account";

const MOST_BARS = 10;

function resetTime(value: string) {
  const at = new Date(value);
  const day = at.toDateString() === new Date().toDateString() ? "today" : "tomorrow";
  return `${day} at ${at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true })}`;
}

export default function DraftsLeft({ userId }: { userId?: number }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["allowance", userId],
    queryFn: fetchAllowance,
    retry: false,
    staleTime: 0, // A draft written a moment ago counts.
  });
  return (
    <section className="account-left" aria-label="Drafts left today">
      {isError ? (
        <>
          <p>We couldn&apos;t check how many drafts you have left.</p>
          <button
            type="button"
            className="poster-link w-fit"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </>
      ) : data ? (
        <>
          <p className="contents">
            <strong>{data.left}</strong>{" "}
            <span>
              of {data.daily_limit}{" "}
              {data.daily_limit === 1 ? "draft or rewrite" : "drafts and rewrites"} left
              today
            </span>
          </p>
          {data.daily_limit <= MOST_BARS ? (
            <div className="account-bars" aria-hidden="true">
              {Array.from({ length: data.daily_limit }, (_, i) => (
                <i key={i} className={i < data.left ? "is-left" : undefined} />
              ))}
            </div>
          ) : null}
          <p>The count starts again {resetTime(data.resets_at)}.</p>
        </>
      ) : (
        <p role="status">Counting your drafts…</p>
      )}
    </section>
  );
}
