"use client";

import { History, RotateCcw } from "lucide-react";
import { Spinner } from "@/components/shared/States";
import type { VersionItem } from "@/lib/api/schemas";

const CHANGE_LABELS: Record<string, string> = {
  generation: "Generated",
  rewrite: "Rewrite",
  restore: "Restored",
  edit: "Edited",
  photos: "Photos updated",
};

export default function VersionsPanel({
  versions,
  currentVersion,
  restoring,
  onRestore,
}: {
  versions: VersionItem[];
  currentVersion: number;
  restoring: boolean;
  onRestore: (version: number) => void;
}) {
  if (versions.length === 0) {
    return (
      <div className="poster-note is-plain">
        Versions will appear here as you rewrite or restore the article.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2">
        <History aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
        Restoring an old version creates a new version — history is never lost.
      </p>
      <ul className="space-y-2">
        {versions.map((version) => {
          const isCurrent = version.version === currentVersion;
          return (
            <li
              key={version.version}
              className={`poster-box flex items-center justify-between gap-3 ${isCurrent ? "is-current" : ""}`}
            >
              <div>
                <p className="font-bold">
                  Version {version.version}{" "}
                  <span className="font-normal">
                    ({CHANGE_LABELS[version.change_type] ?? version.change_type})
                  </span>
                </p>
                <p className="text-[15px]">
                  {version.word_count.toLocaleString()} words ·{" "}
                  {new Date(version.created_at).toLocaleString()}
                </p>
                <p className="text-[15px]">
                  {version.complete_snapshot
                    ? "Content + SEO snapshot"
                    : "Legacy content snapshot"}
                </p>
              </div>
              {isCurrent ? (
                <span className="font-bold">Current</span>
              ) : (
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => onRestore(version.version)}
                  className="poster-button is-line is-small"
                >
                  {restoring ? (
                    <Spinner />
                  ) : (
                    <RotateCcw aria-hidden className="h-4 w-4" />
                  )}
                  Restore
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
