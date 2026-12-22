"use client";

import Link from "next/link";
import BrandLogo from "@/components/brand/BrandLogo";
import { ArticleSkeleton, ErrorBanner } from "@/components/shared/States";
import DiscardChangesDialog from "@/features/articles/DiscardChangesDialog";
import UndoToast from "@/features/articles/UndoToast";
import type { useSession } from "@/features/auth/useSession";
import PostDesk from "./PostDesk";
import PostsHome from "./PostsHome";
import { useWorkspace } from "./useWorkspace";

export default function WritingWorkspace({
  session,
}: {
  session: ReturnType<typeof useSession>;
}) {
  const workspace = useWorkspace(session);
  const { busy, dirty, saving, selectedId, selectedQuery, detail, leaveTo } = workspace;

  return (
    <div className="poster desk">
      {workspace.discard.asking ? (
        <DiscardChangesDialog
          onKeep={workspace.discard.keep}
          onDiscard={workspace.discard.confirm}
        />
      ) : null}
      {workspace.pendingDelete.pending ? (
        <UndoToast
          key={workspace.pendingDelete.pending.id}
          message={`Deleted “${workspace.pendingDelete.pending.title}”.`}
          onUndo={workspace.undoDelete}
        />
      ) : null}

      <header className="desk-bar">
        <Link
          href="/"
          aria-label="SearchScribe home"
          aria-disabled={busy}
          onNavigate={(event) => {
            event.preventDefault();
            leaveTo("/");
          }}
        >
          <BrandLogo />
        </Link>
        <nav aria-label="Workspace">
          <button
            type="button"
            className="desk-link"
            aria-current={selectedId === null ? "page" : undefined}
            disabled={busy}
            onClick={() => workspace.showPosts()}
          >
            All posts
          </button>
          <Link
            href="/account"
            className="desk-link"
            aria-disabled={busy}
            onNavigate={(event) => {
              event.preventDefault();
              leaveTo("/account");
            }}
          >
            Account
          </Link>
          <button
            type="button"
            className="desk-link"
            disabled={busy}
            onClick={() => workspace.requestAction(() => void workspace.logout())}
          >
            Log out
          </button>
          <button
            type="button"
            className="poster-button is-small"
            aria-label="New post"
            disabled={busy}
            onClick={() => workspace.showPosts(() => workspace.focusTopic())}
          >
            New<span className="desk-wide-word">post</span>
          </button>
        </nav>
      </header>

      <main>
        {selectedId === null ? (
          <PostsHome workspace={workspace} />
        ) : selectedQuery.isLoading ? (
          <div className="desk-wait">
            <ArticleSkeleton />
          </div>
        ) : selectedQuery.isError ? (
          <div className="desk-wait">
            <ErrorBanner message={(selectedQuery.error as Error).message} />
            <button
              type="button"
              className="poster-button is-small mt-4"
              onClick={() => workspace.showPosts()}
            >
              Back to all posts
            </button>
          </div>
        ) : detail ? (
          <PostDesk key={detail.id} post={detail} workspace={workspace} />
        ) : null}
      </main>

      {dirty || saving ? (
        <p role="status" className="desk-status">
          {saving ? "Saving changes…" : "Unsaved changes"}
        </p>
      ) : null}
    </div>
  );
}
