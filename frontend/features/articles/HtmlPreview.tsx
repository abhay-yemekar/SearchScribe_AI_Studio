/** The exported page, isolated: no scripts and no access to this site. */
export default function HtmlPreview({ html, title }: { html: string; title: string }) {
  if (!html)
    return (
      <p className="poster-note is-plain">
        The finished page will appear here after your draft is written.
      </p>
    );
  return (
    <iframe
      title={`HTML preview of ${title}`}
      srcDoc={html}
      className="post-preview"
      sandbox=""
    />
  );
}
