"use client";

import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { downloadArticleFile, type ArticleExportFormat } from "@/lib/article-export";

export default function ArticleExport({
  title,
  html,
  markdown,
  disabled = false,
  disabledReason = "Save or discard your changes before exporting.",
}: {
  title: string;
  html: string;
  markdown: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  function download(format: ArticleExportFormat) {
    if (disabled) return;
    setError(null);
    try {
      downloadArticleFile(title, format === "markdown" ? markdown : html, format);
    } catch {
      setError("The download could not start. Please try again.");
    }
  }
  return (
    <div
      role="group"
      aria-label="Export article"
      className="flex flex-wrap items-center gap-2"
    >
      <button
        type="button"
        aria-label="Download HTML"
        disabled={disabled}
        onClick={() => download("html")}
        className="poster-button is-line is-small"
      >
        <Download aria-hidden className="h-4 w-4" /> HTML
      </button>
      <button
        type="button"
        aria-label="Download Markdown"
        disabled={disabled}
        onClick={() => download("markdown")}
        className="poster-button is-line is-small"
      >
        <FileText aria-hidden className="h-4 w-4" /> Markdown
      </button>
      {disabled && (
        <p role="status" className="w-full">
          {disabledReason}
        </p>
      )}
      {error && (
        <p role="alert" className="poster-error w-full">
          {error}
        </p>
      )}
    </div>
  );
}
