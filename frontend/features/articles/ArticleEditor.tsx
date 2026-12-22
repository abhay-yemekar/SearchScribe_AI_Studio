"use client";

import { Plus, Save, Trash2 } from "lucide-react";

import { Spinner } from "@/components/shared/States";
import type { ArticleContent } from "@/lib/api/schemas";
import DiscardChangesDialog from "./DiscardChangesDialog";
import { useEditorDraft, type EditorDraft } from "./useEditorDraft";
import PhotoFigure from "./PhotoFigure";
import OwnText from "./OwnText";
import { linesCodec, paragraphsCodec, RawTextarea } from "./RawTextField";

const field = "poster-input";

function wordCount(content: ArticleContent): number {
  const text = [
    content.title,
    content.introduction,
    ...content.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...section.bullets,
    ]),
    content.conclusion,
  ].join(" ");
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export default function ArticleEditor({
  content,
  saving,
  onSave,
  initialDraft,
  onDraftChange,
  requestDiscard,
  locked,
}: {
  content: ArticleContent;
  saving: boolean;
  onSave: (content: ArticleContent) => void | Promise<void>;
  initialDraft?: EditorDraft<ArticleContent>;
  onDraftChange?: (draft: EditorDraft<ArticleContent>) => void;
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
  } = useEditorDraft({
    source: content,
    saving,
    onSave,
    initialDraft,
    onDraftChange,
    requestDiscard,
  });

  if (!editing) {
    const own = content.story?.lines ?? [];
    return (
      <div className="post-text">
        <div className="post-text-head">
          <p>
            {wordCount(content)} words
            {own.length ? (
              <>
                {" "}
                <mark className="own-line px-1">
                  {own.length === 1 ? "1 line" : `${own.length} lines`} from your story
                </mark>
              </>
            ) : null}
          </p>
          <button
            type="button"
            onClick={start}
            disabled={saving || !!locked}
            className="poster-button is-small"
          >
            Edit post
          </button>
          {locked ? <p className="poster-hint w-full">{locked}</p> : null}
        </div>
        {(content.photos ?? [])
          .filter((photo) => photo.section_id === null)
          .map((photo) => (
            <PhotoFigure key={photo.id} photo={photo} alt={photo.alt} />
          ))}
        <p>
          <OwnText text={content.introduction} lines={own} />
        </p>
        {content.sections.map((section) => (
          <section key={section.id}>
            <h2>{section.heading}</h2>
            {(content.photos ?? [])
              .filter((photo) => photo.section_id === section.id)
              .map((photo) => (
                <PhotoFigure key={photo.id} photo={photo} alt={photo.alt} />
              ))}
            {section.paragraphs.map((paragraph, index) => (
              <p key={index}>
                <OwnText text={paragraph} lines={own} />
              </p>
            ))}
            {section.bullets.length ? (
              <ul>
                {section.bullets.map((bullet, index) => (
                  <li key={index}>
                    <OwnText text={bullet} lines={own} />
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <h2>Conclusion</h2>
        <p>{content.conclusion}</p>
      </div>
    );
  }

  const changeSection = (
    index: number,
    patch: Partial<ArticleContent["sections"][number]>,
  ) => {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    }));
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset disabled={saving} className="space-y-6">
        <label className="poster-label">
          Title
          <input
            className={field}
            value={draft.title}
            maxLength={200}
            required
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
        </label>
        <label className="poster-label">
          Introduction
          <textarea
            className={field}
            rows={5}
            value={draft.introduction}
            required
            onChange={(event) => setDraft({ ...draft, introduction: event.target.value })}
          />
        </label>
        {draft.sections.map((section, index) => (
          <fieldset key={section.id} className="post-section">
            <div className="flex items-center justify-between">
              <legend className="poster-label">Section {index + 1}</legend>
              {(content.photos ?? []).some(
                (photo) => photo.section_id === section.id,
              ) && (
                <p className="poster-hint">
                  Photo attached. Removing this section also removes its photo from the
                  new version.
                </p>
              )}
              {draft.sections.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove section ${index + 1}`}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      sections: draft.sections.filter((_, i) => i !== index),
                    })
                  }
                  className="desk-icon"
                >
                  <Trash2 aria-hidden className="h-5 w-5" />
                </button>
              ) : null}
            </div>
            <input
              aria-label={`Section ${index + 1} heading`}
              className={field}
              value={section.heading}
              required
              onChange={(event) => changeSection(index, { heading: event.target.value })}
            />
            <RawTextarea
              aria-label={`Section ${index + 1} paragraphs`}
              className={field}
              rows={7}
              value={section.paragraphs}
              codec={paragraphsCodec}
              onValueChange={(paragraphs) => changeSection(index, { paragraphs })}
            />
            <RawTextarea
              aria-label={`Section ${index + 1} bullets`}
              className={field}
              rows={3}
              placeholder="One bullet per line"
              value={section.bullets}
              codec={linesCodec}
              onValueChange={(bullets) => changeSection(index, { bullets })}
            />
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              sections: [
                ...draft.sections,
                {
                  id: crypto.randomUUID().replaceAll("-", ""),
                  heading: "New section",
                  paragraphs: ["Start writing…"],
                  bullets: [],
                },
              ],
            })
          }
          className="poster-button is-line is-small"
        >
          <Plus className="h-4 w-4" /> Add section
        </button>
        <label className="poster-label">
          Conclusion
          <textarea
            className={field}
            rows={5}
            value={draft.conclusion}
            required
            onChange={(event) => setDraft({ ...draft, conclusion: event.target.value })}
          />
        </label>
        <div className="post-save">
          <button
            type="button"
            onClick={cancel}
            className="poster-button is-line is-small"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !dirty}
            className="poster-button is-red is-small"
          >
            {saving ? <Spinner /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : "Save version"}
          </button>
        </div>
      </fieldset>
      {confirmCancel ? <DiscardChangesDialog onKeep={keep} onDiscard={discard} /> : null}
    </form>
  );
}
