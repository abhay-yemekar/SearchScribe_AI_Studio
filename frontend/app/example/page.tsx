import type { Metadata } from "next";
import SitePage from "@/components/poster/SitePage";
import PostBody from "@/features/articles/PostBody";
import ResearchPanel from "@/features/articles/ResearchPanel";
import { articleContentSchema } from "@/lib/api/schemas";
import example from "@/lib/example-post.json";

export const metadata: Metadata = {
  title: "A real post | SearchScribe",
  description:
    "An unedited SearchScribe draft: the writer's answers, the post, its sources, and what to check before posting.",
  alternates: { canonical: "/example" },
};

const post = articleContentSchema.parse(example);
const PARK = "https://www.eravikulamnationalpark.in";

export default function ExamplePage() {
  return (
    <SitePage>
      <section className="site-head">
        <h1 className="poster-title">One post, nothing edited</h1>
        <p>
          We gave SearchScribe a topic and three answers. This is what came back on 24
          December 2026, followed by what we would check before posting it. The visit is
          invented for this page. The draft and its sources are real.
        </p>
      </section>

      <section className="site-told" aria-labelledby="told-title">
        <h2 id="told-title">What the writer said</h2>
        <dl>
          {post.story?.answers.map(({ question, answer }) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd lang="hi-Latn">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="site-post">
        <article className="post-text" aria-labelledby="post-title">
          <h2 id="post-title" className="poster-title">
            {post.title}
          </h2>
          <PostBody content={post} />
        </article>
        <aside aria-label="Sources of the post">
          <ResearchPanel research={post.research} expanded />
        </aside>
      </div>

      <section className="site-checks" aria-labelledby="checks-title">
        <h2 id="checks-title">What we would check before posting</h2>
        <ul>
          <li>
            <h3>The child&apos;s ticket</h3>
            <p>
              One source says ₹50 and another ₹95, so the draft gives both. The
              park&apos;s own site lists ₹200 for Indian adults and no price for a child.
              Ask the park before you promise a number.
            </p>
          </li>
          <li>
            <h3>The closing dates</h3>
            <p>
              “Usually around February and March” is right. The park names the days: 1
              February to 1 April.
            </p>
          </li>
          <li>
            <h3>The opening time</h3>
            <p>
              The writer says to come before 8, and the draft never says why. Entry is
              from 8 am to 2 pm. One line is worth adding.
            </p>
          </li>
        </ul>
        <p>
          These facts come from{" "}
          <a
            className="poster-link"
            href={PARK}
            target="_blank"
            rel="noopener noreferrer"
          >
            the park&apos;s own site
          </a>
          , read on 24 December 2026. The draft did not find that site, which is why it
          pays to look yourself.
        </p>
        <p className="mt-4">
          We ran the same topic and answers three times and picked one of the drafts. An
          open AI model, gpt-oss-120b, wrote it on our test setup. The live site can use
          another model, so your drafts may read differently.
        </p>
      </section>
    </SitePage>
  );
}
