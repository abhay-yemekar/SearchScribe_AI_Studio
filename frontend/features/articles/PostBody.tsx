import type { ArticleContent } from "@/lib/api/schemas";
import OwnText from "./OwnText";
import PhotoFigure from "./PhotoFigure";

/** A post as it is read: photos, text, and the writer's own lines marked. */
export default function PostBody({ content }: { content: ArticleContent }) {
  const own = content.story?.lines ?? [];
  const photos = (section: string | null) =>
    (content.photos ?? [])
      .filter((photo) => photo.section_id === section)
      .map((photo) => <PhotoFigure key={photo.id} photo={photo} alt={photo.alt} />);
  return (
    <>
      {photos(null)}
      <p>
        <OwnText text={content.introduction} lines={own} />
      </p>
      {content.sections.map((section) => (
        <section key={section.id}>
          <h2>{section.heading}</h2>
          {photos(section.id)}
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
      <section>
        <h2>Conclusion</h2>
        <p>
          <OwnText text={content.conclusion} lines={own} />
        </p>
      </section>
    </>
  );
}
