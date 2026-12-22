"use client";

import { Save } from "lucide-react";

import { Spinner } from "@/components/shared/States";
import { SEO_LIMITS, type Seo } from "@/lib/api/schemas";
import DiscardChangesDialog from "./DiscardChangesDialog";
import { commaListCodec, RawInput } from "./RawTextField";
import { useEditorDraft, type EditorDraft } from "./useEditorDraft";

const MAX_KEYWORDS = 15;

const field = "poster-input";

function LengthMeter({ value, limit }: { value: number; limit: number }) {
  const over = value > limit;
  const near = value > limit * 0.9;
  return (
    <span className={over ? "poster-error" : near ? "font-bold" : undefined}>
      {value}/{limit} {over ? "— too long for SERP display" : ""}
    </span>
  );
}

function SeoReviewStatus({ seo, editing = false }: { seo: Seo; editing?: boolean }) {
  const status = seo.review_status ?? "unknown";
  const messages = {
    generated: {
      title: "AI draft — review before publishing",
      description:
        "Check the title, description, and keywords against the post before publishing.",
    },
    needs_review: {
      title: "Needs review",
      description:
        "These details need another review: the post may have changed, or SEO generation could not complete. Edit the title, description, and keywords before publishing.",
    },
    edited: {
      title: "Edited by you",
      description:
        "Your edits are saved. Check accuracy and search display before publishing.",
    },
    unknown: {
      title: "Review SEO before publishing",
      description:
        "The source of this metadata is not recorded. Check the title, description, and keywords before publishing.",
    },
  };
  const message = messages[status];

  return (
    <section aria-label="SEO review status" className="poster-note is-plain">
      <h3 className="font-bold">{message.title}</h3>
      <p className="mt-1">{message.description}</p>
      {editing ? (
        <p className="mt-2">
          This status applies to the saved version. Your changes have not been saved.
        </p>
      ) : null}
    </section>
  );
}

export default function SeoPanel({
  seo,
  saving,
  onSave,
  initialDraft,
  onDraftChange,
  requestDiscard,
  locked,
}: {
  seo: Seo | null;
  saving: boolean;
  onSave: (seo: Seo) => void | Promise<void>;
  initialDraft?: EditorDraft<Seo | null>;
  onDraftChange?: (draft: EditorDraft<Seo | null>) => void;
  requestDiscard?: (action: () => void) => void;
  /** Why editing can't start now, when another part has unsaved changes. */
  locked?: string;
}) {
  const {
    draft,
    editing,
    dirty,
    change: setDraft,
    start,
    cancel,
    submit,
    confirmCancel,
    keep,
    discard,
  } = useEditorDraft<Seo | null>({
    source: seo,
    saving,
    initialDraft,
    onDraftChange,
    requestDiscard,
    onSave: (value) => (value ? onSave(value) : undefined),
  });

  if (!seo || !draft) {
    return (
      <div className="poster-note is-plain">
        SEO metadata will appear here after generation.
      </div>
    );
  }

  if (editing) {
    const extraKeywords = draft.keywords.length - MAX_KEYWORDS;
    return (
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit({
            ...draft,
            keywords: draft.keywords.map((keyword) => keyword.trim()).filter(Boolean),
            canonical_url: draft.canonical_url?.trim() || null,
          });
        }}
      >
        <SeoReviewStatus seo={seo} editing />
        <fieldset disabled={saving} className="space-y-5">
          <label className="poster-label">
            <span className="flex items-center justify-between">
              SEO Title
              <LengthMeter value={draft.title.length} limit={SEO_LIMITS.title} />
            </span>
            <input
              className={field}
              value={draft.title}
              maxLength={200}
              required
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>

          <label className="poster-label">
            <span className="flex items-center justify-between">
              Meta Description
              <LengthMeter
                value={draft.description.length}
                limit={SEO_LIMITS.description}
              />
            </span>
            <textarea
              className={field}
              rows={4}
              value={draft.description}
              maxLength={400}
              required
              onChange={(event) =>
                setDraft({ ...draft, description: event.target.value })
              }
            />
          </label>

          <label className="poster-label">
            Keywords
            <RawInput
              className={field}
              value={draft.keywords}
              codec={commaListCodec}
              required
              placeholder="travel, kerala, backwaters"
              aria-invalid={extraKeywords > 0}
              aria-describedby="seo-keywords-help"
              onValueChange={(keywords) => setDraft({ ...draft, keywords })}
            />
            <span
              id="seo-keywords-help"
              className={extraKeywords > 0 ? "poster-error" : "poster-hint"}
            >
              {extraKeywords > 0
                ? `Remove ${extraKeywords} keyword${extraKeywords === 1 ? "" : "s"}: up to ${MAX_KEYWORDS} are allowed.`
                : `Separate up to ${MAX_KEYWORDS} keywords with commas.`}
            </span>
          </label>

          <div className="space-y-5">
            <label className="poster-label">
              Open Graph Title
              <input
                className={field}
                value={draft.og_title ?? ""}
                maxLength={200}
                onChange={(event) =>
                  setDraft({ ...draft, og_title: event.target.value || null })
                }
              />
            </label>
            <label className="poster-label">
              Robots
              <select
                className={field}
                value={draft.robots}
                onChange={(event) =>
                  setDraft({ ...draft, robots: event.target.value as Seo["robots"] })
                }
              >
                <option value="index, follow">Index and follow</option>
                <option value="noindex, follow">Do not index</option>
              </select>
            </label>
          </div>

          <label className="poster-label">
            Open Graph Description
            <textarea
              className={field}
              rows={3}
              value={draft.og_description ?? ""}
              maxLength={400}
              onChange={(event) =>
                setDraft({ ...draft, og_description: event.target.value || null })
              }
            />
          </label>

          <label className="poster-label">
            Canonical URL
            <input
              className={field}
              value={draft.canonical_url ?? ""}
              type="url"
              maxLength={500}
              placeholder="https://example.com/article"
              onChange={(event) =>
                setDraft({ ...draft, canonical_url: event.target.value || null })
              }
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={cancel}
              className="poster-button is-line is-small"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                !dirty ||
                draft.keywords.every((keyword) => !keyword.trim()) ||
                extraKeywords > 0
              }
              className="poster-button is-red is-small"
            >
              {saving ? <Spinner /> : <Save className="h-4 w-4" />}
              {saving ? "Saving…" : "Save version"}
            </button>
          </div>
        </fieldset>
        {confirmCancel ? (
          <DiscardChangesDialog onKeep={keep} onDiscard={discard} />
        ) : null}
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <SeoReviewStatus seo={seo} />
      <div>
        <button
          type="button"
          onClick={start}
          disabled={saving || !!locked}
          className="poster-button is-small"
        >
          Edit SEO
        </button>
        {locked ? <p className="poster-hint">{locked}</p> : null}
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="poster-label">SEO Title</h3>
          <LengthMeter value={seo.title.length} limit={SEO_LIMITS.title} />
        </div>
        <p className="poster-box">{seo.title}</p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="poster-label">Meta Description</h3>
          <LengthMeter value={seo.description.length} limit={SEO_LIMITS.description} />
        </div>
        <p className="poster-box">{seo.description}</p>
      </div>

      <div>
        <h3 className="poster-label">Keywords</h3>
        <ul className="flex flex-wrap gap-2">
          {seo.keywords.map((keyword) => (
            <li key={keyword} className="poster-chip">
              {keyword}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-5">
        <div>
          <h3 className="poster-label">Open Graph Title</h3>
          <p className="poster-box">{seo.og_title ?? seo.title}</p>
        </div>
        <div>
          <h3 className="poster-label">Robots</h3>
          <p className="poster-box">{seo.robots}</p>
        </div>
      </div>

      <div>
        <h3 className="poster-label">Open Graph Description</h3>
        <p className="poster-box">{seo.og_description ?? seo.description}</p>
      </div>

      {seo.canonical_url ? (
        <div>
          <h3 className="poster-label">Canonical URL</h3>
          <a
            href={seo.canonical_url}
            target="_blank"
            rel="noreferrer"
            className="poster-box poster-link block break-all"
          >
            {seo.canonical_url}
          </a>
        </div>
      ) : null}
    </div>
  );
}
