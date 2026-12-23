import type { ArticleContent } from "@/lib/api/schemas";

function sourceLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function siteName(href: string) {
  return new URL(href).hostname.replace(/^www\./, "");
}

function displayDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const label = date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
    timeZone: "UTC",
  });
  return dateOnly ? label : `${label} UTC`;
}

export default function ResearchPanel({
  research,
  expanded = false,
}: {
  research: ArticleContent["research"];
  expanded?: boolean;
}) {
  const hasSources =
    research?.status === "sources_retrieved" && research.sources.length > 0;
  const retrieved = hasSources ? displayDate(research.retrieved_at) : null;

  return (
    <section aria-label="Article sources" className="space-y-4">
      <p role="status" className="poster-note is-plain">
        {hasSources ? (
          <>
            <strong className="font-bold">Sources retrieved.</strong> Review the links and
            claims before publishing. Retrieval does not guarantee complete coverage or
            confirm the latest social post; edits are not automatically fact-checked.
          </>
        ) : (
          "Unresearched draft. No live sources are recorded for this version; verify factual and time-sensitive claims before publishing."
        )}
      </p>
      {retrieved ? (
        <p>
          Retrieved: <time dateTime={research!.retrieved_at!}>{retrieved}</time>
        </p>
      ) : null}
      {hasSources ? (
        <details open={expanded}>
          <summary className="poster-link w-fit cursor-pointer">
            View {research.sources.length}{" "}
            {research.sources.length === 1 ? "source" : "sources"}
          </summary>
          <ol className="mt-4 space-y-3">
            {research.sources.map((source) => {
              const href = sourceLink(source.url);
              const published = displayDate(source.published_at);
              return (
                <li key={source.id} className="poster-box min-w-0 wrap-break-word">
                  <span className="mr-1 font-bold">[{source.id}]</span>
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="poster-link"
                    >
                      {source.title || "Source"}
                    </a>
                  ) : (
                    <span>{source.title || "Source"} (link unavailable)</span>
                  )}
                  {href ? <p className="poster-hint">{siteName(href)}</p> : null}
                  {published ? (
                    <p className="poster-hint">
                      Reported publication/update (estimated):{" "}
                      <time dateTime={source.published_at!}>{published}</time>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </details>
      ) : null}
    </section>
  );
}
