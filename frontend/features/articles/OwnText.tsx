import type { ArticleContent } from "@/lib/api/schemas";

type OwnLines = NonNullable<ArticleContent["story"]>["lines"];

/** Article text with the sentences that came from the writer's own answers marked. */
export default function OwnText({ text, lines }: { text: string; lines: OwnLines }) {
  const found = lines
    .map((line) => ({ start: text.indexOf(line.text), length: line.text.length }))
    .filter(({ start }) => start >= 0)
    .sort((a, b) => a.start - b.start);
  if (!found.length) return text;
  const parts = [];
  let position = 0;
  for (const { start, length } of found) {
    if (start < position) continue; // Overlaps a line that is already marked.
    parts.push(
      text.slice(position, start),
      <mark key={start} className="own-line">
        {text.slice(start, start + length)}
      </mark>,
    );
    position = start + length;
  }
  return [...parts, text.slice(position)];
}
