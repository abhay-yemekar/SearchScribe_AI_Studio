"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Camera, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { ErrorBanner, Spinner } from "@/components/shared/States";
import { searchArticlePhotos } from "@/lib/api/articles";
import type {
  ArticleDetail,
  PhotoAsset,
  PhotoChoice,
  PhotoSuggestion,
} from "@/lib/api/schemas";
import { useEditorDraft, type EditorDraft } from "./useEditorDraft";
import PhotoFigure from "./PhotoFigure";
import DiscardChangesDialog from "./DiscardChangesDialog";

export type PhotoDraft = PhotoChoice & { asset: PhotoAsset };
const field = "poster-input";

export default function PhotosPanel({
  article,
  saving,
  onSave,
  initialDraft,
  onDraftChange,
  requestDiscard,
  locked,
}: {
  article: ArticleDetail;
  saving: boolean;
  onSave: (photos: PhotoDraft[]) => Promise<void>;
  initialDraft?: EditorDraft<PhotoDraft[]>;
  onDraftChange: (draft: EditorDraft<PhotoDraft[]>) => void;
  requestDiscard: (action: () => void) => void;
  /** Why editing can't start now, when another part has unsaved changes. */
  locked?: string;
}) {
  const source = useMemo(
    () =>
      (article.content.photos ?? []).map((photo) => ({
        asset: photo,
        id: photo.id,
        alt: photo.alt,
        section_id: photo.section_id,
      })),
    [article.content.photos],
  );
  const editor = useEditorDraft<PhotoDraft[]>({
    source,
    saving,
    onSave,
    initialDraft,
    onDraftChange,
    requestDiscard,
  });
  const [query, setQuery] = useState(
    (article.seo?.keywords[0] || article.query).slice(0, 120),
  );
  const [results, setResults] = useState<PhotoSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultQuery, setResultQuery] = useState("");
  const positions = [
    { id: null, label: "Cover · before the introduction" },
    ...article.content.sections.map((section) => ({
      id: section.id,
      label: section.heading,
    })),
  ];

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (searching || saving || query.trim().length < 3) return;
    setSearching(true);
    setSearched(false);
    setResults([]);
    setError(null);
    try {
      const response = await searchArticlePhotos(article.id, query.trim());
      setResults(response.photos);
      setResultQuery(response.query);
      setSearched(true);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Photo search failed. Try again.",
      );
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-4">
          Choose a cover or a photo for a section. Its credit stays with every version and
          export.
        </p>
        {!editor.editing && (
          <button
            type="button"
            onClick={editor.start}
            disabled={saving || !!locked}
            className="poster-button is-small"
          >
            <Camera className="h-5 w-5" aria-hidden />
            {source.length ? "Edit photos" : "Choose photos"}
          </button>
        )}
        {locked ? <p className="poster-hint">{locked}</p> : null}
      </div>

      {!editor.editing ? (
        source.length ? (
          source.map((photo) => (
            <PhotoFigure key={photo.id} photo={photo.asset} alt={photo.alt} />
          ))
        ) : (
          <div className="poster-note is-plain">
            No photos yet. Keep it text-only, or choose a photo when it adds to the post.
          </div>
        )
      ) : (
        <>
          <form onSubmit={search}>
            <label htmlFor="photo-search" className="poster-label">
              Search Wikimedia Commons
            </label>
            <div className="mt-1 flex flex-wrap gap-2">
              <input
                id="photo-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={120}
                minLength={3}
                required
                className={`${field} min-w-0 flex-1 basis-48`}
                placeholder="A place, subject, or visual idea"
              />
              <button
                type="submit"
                disabled={searching || saving || query.trim().length < 3}
                className="poster-button is-small"
              >
                {searching ? <Spinner /> : <Search className="h-4 w-4" aria-hidden />}{" "}
                Search photos
              </button>
            </div>
            <p className="poster-hint">
              Only your search words are sent to Commons. Results are illustrative; check
              the file page for relevance, license and any additional restrictions.
            </p>
          </form>
          {error && <ErrorBanner message={error} />}
          {searched && (
            <p role="status">
              {results.length
                ? `${results.length} results for “${resultQuery}”`
                : "No suitable licensed photos found. Try a broader subject or place."}
            </p>
          )}
          <div className="photo-results">
            {results.map((photo) => {
              const used = editor.draft.some(
                (item) => item.asset.source_id === photo.source_id,
              );
              const slot = positions.find(
                (position) =>
                  !editor.draft.some((item) => item.section_id === position.id),
              );
              return (
                <article key={photo.source_id} className="bg-white">
                  <Image
                    src={photo.preview_url}
                    alt={photo.title}
                    width={photo.width}
                    height={photo.height}
                    unoptimized
                    className="aspect-4/3 w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="space-y-2 p-3">
                    <p className="line-clamp-2 font-bold">{photo.title}</p>
                    <p className="text-[15px]">
                      {photo.width} × {photo.height}
                      {photo.width >= 3840 && photo.height >= 2160
                        ? " · 4K original"
                        : ""}
                    </p>
                    <p className="line-clamp-2 text-[15px]">
                      {photo.creator} · {photo.license_name}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <a
                        href={photo.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="poster-link inline-flex items-center gap-1 text-[15px]"
                      >
                        File & license <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                      <button
                        type="button"
                        disabled={saving || used || !slot || editor.draft.length >= 4}
                        onClick={() => {
                          if (slot)
                            editor.change([
                              ...editor.draft,
                              {
                                asset: photo,
                                selection_token: photo.selection_token,
                                alt: photo.title
                                  .replace(/\.(jpe?g|png|webp)$/i, "")
                                  .replaceAll("_", " "),
                                section_id: slot.id,
                              },
                            ]);
                        }}
                        className="poster-button is-small"
                      >
                        <Plus className="h-3 w-3" aria-hidden />
                        {used ? "Selected" : "Select"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void editor.submit();
            }}
            className="space-y-4"
          >
            <fieldset disabled={saving} className="space-y-4">
              <legend className="poster-label">
                In this article · {editor.draft.length}/4
              </legend>
              {editor.draft.map((item, index) => (
                <div key={item.id ?? item.asset.source_id} className="poster-box">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate font-bold">{item.asset.title}</p>
                    <button
                      type="button"
                      aria-label={`Remove photo ${index + 1}`}
                      onClick={() =>
                        editor.change(editor.draft.filter((_, i) => i !== index))
                      }
                      className="desk-icon"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  <label className="poster-label">
                    Position
                    <select
                      value={item.section_id ?? "cover"}
                      className={field}
                      onChange={(event) =>
                        editor.change(
                          editor.draft.map((entry, i) =>
                            i === index
                              ? {
                                  ...entry,
                                  section_id:
                                    event.target.value === "cover"
                                      ? null
                                      : event.target.value,
                                }
                              : entry,
                          ),
                        )
                      }
                    >
                      {positions.map((position) => (
                        <option
                          key={position.id ?? "cover"}
                          value={position.id ?? "cover"}
                          disabled={editor.draft.some(
                            (entry, i) => i !== index && entry.section_id === position.id,
                          )}
                        >
                          {position.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="poster-label mt-3">
                    Alt text · describe what the reader needs to know
                    <input
                      required
                      maxLength={300}
                      value={item.alt}
                      className={field}
                      onChange={(event) =>
                        editor.change(
                          editor.draft.map((entry, i) =>
                            i === index ? { ...entry, alt: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <p className="poster-hint">
                    Credit retained: {item.asset.creator} · {item.asset.license_name}
                  </p>
                </div>
              ))}
              <p className="poster-hint">
                Review the suggested alt text. Exports link to the hosted images;
                full-resolution originals are available on each file page.
              </p>
              <div className="post-save">
                <button
                  type="button"
                  onClick={editor.cancel}
                  className="poster-button is-line is-small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editor.dirty || saving}
                  className="poster-button is-red is-small"
                >
                  {saving && <Spinner />}
                  {saving ? "Saving…" : "Save photos"}
                </button>
              </div>
            </fieldset>
          </form>
        </>
      )}
      {editor.confirmCancel && (
        <DiscardChangesDialog onKeep={editor.keep} onDiscard={editor.discard} />
      )}
    </div>
  );
}
