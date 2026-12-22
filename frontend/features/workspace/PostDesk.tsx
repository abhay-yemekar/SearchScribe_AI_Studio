"use client";

import { useEffect, useRef } from "react";
import { CopyPlus, Trash2 } from "lucide-react";
import Tabs, { type TabDefinition } from "@/components/shared/Tabs";
import { Spinner } from "@/components/shared/States";
import ArticleEditor from "@/features/articles/ArticleEditor";
import ArticleExport from "@/features/articles/ArticleExport";
import HtmlPreview from "@/features/articles/HtmlPreview";
import PhotosPanel from "@/features/articles/PhotosPanel";
import ResearchPanel from "@/features/articles/ResearchPanel";
import SeoPanel from "@/features/articles/SeoPanel";
import VersionsPanel from "@/features/articles/VersionsPanel";
import type { ArticleDetail } from "@/lib/api/schemas";
import RequestStatus from "./RequestStatus";
import type { Workspace } from "./useWorkspace";

/** One post: the text, with its sources, SEO, photos, versions and preview beside it. */
export default function PostDesk({
  post,
  workspace,
}: {
  post: ArticleDetail;
  workspace: Workspace;
}) {
  const { wide, busy, draft, activeTab, editorKey, editLock } = workspace;
  const title = useRef<HTMLHeadingElement>(null);
  // The page changed under the reader; start at the new post's title.
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, []);

  const text = (
    <ArticleEditor
      key={editorKey("article")}
      content={post.content}
      initialDraft={draft?.kind === "article" ? draft.editor : undefined}
      onDraftChange={workspace.updateArticleDraft}
      requestDiscard={workspace.requestAction}
      saving={busy}
      locked={editLock("article")}
      onSave={workspace.saveContent}
    />
  );
  const details: TabDefinition[] = [
    {
      key: "sources",
      label: "Sources",
      content: <ResearchPanel research={post.content.research} expanded />,
    },
    {
      key: "seo",
      label: "SEO",
      content: (
        <SeoPanel
          key={editorKey("seo")}
          seo={post.seo}
          initialDraft={draft?.kind === "seo" ? draft.editor : undefined}
          onDraftChange={workspace.updateSeoDraft}
          requestDiscard={workspace.requestAction}
          saving={busy}
          locked={editLock("seo")}
          onSave={workspace.saveSeo}
        />
      ),
    },
    {
      key: "photos",
      label: "Photos",
      content: (
        <PhotosPanel
          key={editorKey("photos")}
          article={post}
          saving={busy}
          locked={editLock("photos")}
          initialDraft={draft?.kind === "photos" ? draft.editor : undefined}
          onDraftChange={workspace.updatePhotoDraft}
          requestDiscard={workspace.requestAction}
          onSave={workspace.savePhotos}
        />
      ),
    },
    {
      key: "versions",
      label: "Versions",
      content: (
        <VersionsPanel
          versions={workspace.versionsQuery.data?.items ?? []}
          currentVersion={post.current_version}
          restoring={busy}
          onRestore={(version) =>
            workspace.requestAction(() =>
              workspace.restore.mutate({ version, base: post.current_version }),
            )
          }
        />
      ),
    },
    {
      key: "preview",
      label: "Preview",
      content: <HtmlPreview html={post.html} title={post.title} />,
    },
  ];

  return (
    <>
      <PostHead post={post} workspace={workspace} titleRef={title} />
      <RequestStatus workspace={workspace} />
      {wide ? (
        <div className="desk-columns">
          <section aria-label="Post" className="desk-text">
            {text}
          </section>
          <div className="desk-side">
            <Tabs
              label="Post details"
              active={activeTab === "article" ? "sources" : activeTab}
              onChange={workspace.showTab}
              tabs={details}
            />
          </div>
        </div>
      ) : (
        <Tabs
          label="Post and details"
          active={activeTab}
          onChange={workspace.showTab}
          tabs={[{ key: "article", label: "Post", content: text }, ...details]}
        />
      )}
    </>
  );
}

function PostHead({
  post,
  workspace,
  titleRef,
}: {
  post: ArticleDetail;
  workspace: Workspace;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { wide, busy, dirty, recovery, rewrite, requestAction, style, styles } =
    workspace;
  const research = post.content.research;
  const actions = (
    <div className="desk-actions">
      <ArticleExport
        title={post.title}
        html={post.html}
        markdown={post.markdown}
        disabled={dirty || busy}
        disabledReason={
          dirty
            ? "Save or discard your changes before exporting."
            : "Wait for the current action to finish before exporting."
        }
      />
      <div className="desk-rewrite">
        <label htmlFor="style">Rewrite as</label>
        <select
          id="style"
          value={style}
          onChange={(event) => workspace.setStyle(event.target.value)}
        >
          {styles.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="poster-button is-small"
          disabled={busy || !!recovery.pendingKey}
          onClick={() => requestAction(() => rewrite.mutate())}
        >
          {rewrite.isPending ? <Spinner /> : null}
          {rewrite.isPending ? "Rewriting…" : "Rewrite"}
        </button>
      </div>
      <button
        type="button"
        className="desk-icon"
        aria-label="Duplicate post"
        title="Duplicate post"
        disabled={busy}
        onClick={() => requestAction(() => workspace.duplicate.mutate(post.id))}
      >
        <CopyPlus aria-hidden className="h-5 w-5" />
      </button>
      <button
        type="button"
        className="desk-icon"
        aria-label={`Delete ${post.title}`}
        title="Delete post"
        disabled={busy}
        onClick={() => workspace.deletePost(post)}
      >
        <Trash2 aria-hidden className="h-5 w-5" />
      </button>
    </div>
  );
  return (
    <div className="desk-head">
      <h1 ref={titleRef} tabIndex={-1} className="poster-title outline-hidden">
        {post.title}
      </h1>
      <div className="desk-line">
        <p className="desk-meta">
          <span>Version {post.current_version}</span>
          <button
            type="button"
            className="poster-link"
            onClick={() => workspace.showTab("sources")}
          >
            {research?.status === "sources_retrieved"
              ? `${research.sources.length} ${research.sources.length === 1 ? "source" : "sources"}`
              : "Unresearched draft"}
          </button>
        </p>
        {wide ? (
          actions
        ) : (
          <details className="desk-more">
            <summary className="poster-button is-line is-small">Export and more</summary>
            {actions}
          </details>
        )}
      </div>
    </div>
  );
}
