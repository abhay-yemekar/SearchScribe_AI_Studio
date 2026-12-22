import { ErrorBanner } from "@/components/shared/States";
import type { Workspace } from "./useWorkspace";

/** What went wrong, or an earlier draft request whose answer never arrived. */
export default function RequestStatus({ workspace }: { workspace: Workspace }) {
  const { actionError, recovery, sharedPending, checkRequest } = workspace;
  const waiting = (recovery.pendingKey || recovery.notice) && !sharedPending;
  if (!actionError && !waiting) return null;
  return (
    <div className="desk-messages">
      {actionError ? <ErrorBanner message={actionError} /> : null}
      {waiting ? (
        <div role="status" className="poster-note">
          <p>
            {recovery.notice ??
              "An earlier draft may still be on its way. Check it before you start another."}
          </p>
          {recovery.pendingKey ? (
            <button
              type="button"
              className="poster-link mt-2"
              disabled={recovery.checking}
              onClick={() => void checkRequest()}
            >
              {recovery.checking ? "Checking…" : "Check previous request"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
