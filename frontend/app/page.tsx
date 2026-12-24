import type { Metadata } from "next";
import Link from "next/link";
import PosterArt from "@/components/poster/PosterArt";
import SiteFooter from "@/components/poster/SiteFooter";
import SiteHeader from "@/components/poster/SiteHeader";
import TopicStart from "@/features/home/TopicStart";
import { AVAILABLE, NEXT } from "@/lib/feature-status";

export const metadata: Metadata = {
  title: "SearchScribe | Blog posts from your own experience, with sources",
  description:
    "Answer three questions about what you did and saw. SearchScribe adds researched facts, keeps every source beside the draft, and exports a clean post.",
  alternates: { canonical: "/" },
};

const QUESTIONS = [
  [
    "Is it free?",
    "Yes, while it is a noncommercial beta. The AI and search services behind it have daily limits, so each account gets a few drafts a day and the service can be busy.",
  ],
  [
    "Can I publish the draft as it is?",
    "Read it first. AI can get facts, tone and names wrong. Every source is listed beside the draft, so you can check a fact without searching for it again.",
  ],
  [
    "Can I use the post on my own blog?",
    "Yes. Download it as HTML or Markdown and paste it into WordPress, Blogger or any other site. Photo credits come with it.",
  ],
  [
    "Do I need a Google account?",
    "No. Sign up with an email and a password, or use Google. You can connect Google later from your account.",
  ],
];

export default function HomePage() {
  return (
    <div className="poster landing">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main-content">
        <section className="landing-blocks">
          <div className="landing-claim">
            {/* The spaces keep the sentences apart when the title is read as one line. */}
            <h1>
              <span>Write it. </span>
              <span>Check it. </span>
              <span>Post it.</span>
            </h1>
          </div>
          <div className="landing-art">
            <PosterArt />
          </div>
          <TopicStart />
          <p className="landing-lead">
            SearchScribe asks what happened to you, reads whole web pages for the facts,
            and keeps every source beside the draft.
          </p>
        </section>

        <section className="landing-proof" aria-labelledby="proof-title">
          <h2 id="proof-title">You tell it. We look up the rest.</h2>
          <div>
            <div className="landing-said">
              <h3>What you say</h3>
              <blockquote lang="hi-Latn">
                Saturday ko 11 baje Eravikulam pahunche. Bus ki line do ghante ki thi.
              </blockquote>
              <p>Type it or speak it, in any language.</p>
            </div>
            <div className="landing-post">
              <h3>What the post says</h3>
              <p>
                <span className="own-line">
                  We reached Eravikulam at 11 on a Saturday and stood in the bus line for
                  two hours.
                </span>{" "}
                The park closes from February to March, so the Nilgiri tahr can calve in
                peace [S1].
              </p>
              <p>
                Your own lines are marked in blue, so you always know which ones they are.
              </p>
            </div>
            <div className="landing-source">
              <h3>Where the fact comes from</h3>
              <p className="poster-box">
                <strong>[S1]</strong>{" "}
                <a
                  className="poster-link"
                  href="https://www.eravikulamnationalpark.in"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Eravikulam National Park, visitor guidelines
                </a>
                <span className="poster-hint block">eravikulamnationalpark.in</span>
              </p>
              <p>One click opens the page, so you can check it yourself.</p>
            </div>
          </div>
          <p className="landing-note">
            The visit is an invented example. The closing months and the source are real.
          </p>
        </section>

        <section className="landing-three" aria-label="What you get">
          <div>
            <h2>Something only you could write</h2>
            <p>
              Three short questions about what you did, paid and got wrong. No other post
              has your answers.
            </p>
          </div>
          <div>
            <h2>Facts with their sources</h2>
            <p>
              We read whole web pages, search official sites separately, and prefer pages
              about your country. Each source is one click away.
            </p>
          </div>
          <div>
            <h2>Ready for your blog</h2>
            <p>
              Edit, rewrite in six styles, add credited photos, and download HTML or
              Markdown. Every saved version can come back.
            </p>
          </div>
        </section>

        <section className="landing-status">
          <div>
            <h2>Works today</h2>
            <ul>
              {AVAILABLE.map(({ name }) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            <Link href="/features" className="poster-link">
              What each one does
            </Link>
          </div>
          <div>
            <h2>Coming next</h2>
            <dl>
              {NEXT.map(({ name, detail }) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="landing-questions" aria-labelledby="questions-title">
          <h2 id="questions-title">Good to know</h2>
          <div>
            {QUESTIONS.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-close">
          <h2>What will you write first?</h2>
          <Link href="/login?mode=signup" className="poster-button">
            Start writing
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
