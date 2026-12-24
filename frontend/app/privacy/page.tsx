import type { Metadata } from "next";
import SitePage from "@/components/poster/SitePage";

export const metadata: Metadata = {
  title: "Privacy | SearchScribe",
  description:
    "What SearchScribe keeps, which services receive which part of it, and what you can't do yet.",
  alternates: { canonical: "/privacy" },
};

const RECEIVERS = [
  {
    name: "Google Gemini or Groq",
    gets: "Your topic, your answers and the text of the post",
    why: "To ask questions, write and rewrite",
  },
  {
    name: "Tavily",
    gets: "Your topic, up to two search phrases and your readers' country. Never your answers",
    why: "To search the web",
  },
  {
    name: "Wikimedia Commons",
    gets: "Your photo search words. When a photo loads, the viewer's IP address and browser",
    why: "To find and show photos",
  },
  {
    name: "Resend",
    gets: "Your email address, your name and the email itself",
    why: "To send account emails",
  },
  {
    name: "Google",
    gets: "That you are logging in here, if you choose Google login",
    why: "To confirm it is you",
  },
  {
    name: "Sentry",
    gets: "Error reports, set up to leave out your name, email, topics and posts",
    why: "To find and fix faults",
  },
  {
    name: "Vercel, Render and Neon",
    gets: "Everything you send to or save on this site",
    why: "To run the website, the server and the database",
  },
];

export default function PrivacyPage() {
  return (
    <SitePage closing={false}>
      <section className="site-head">
        <h1 className="poster-title">What we keep, and who sees it</h1>
        <p>
          SearchScribe is a free beta run by one person. There are no ads and no visitor
          tracking. Please don&apos;t put secrets or other people&apos;s private details
          in a topic or an answer.
        </p>
      </section>

      <section className="site-receivers" aria-labelledby="receivers-title">
        <h2 id="receivers-title">Who receives what</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Service</th>
              <th scope="col">What it receives</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            {RECEIVERS.map(({ name, gets, why }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{gets}</td>
                <td>{why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="site-text">
        <section>
          <h2>Your account and posts</h2>
          <p>
            The database holds your name, email, posts, their search details and every
            saved version, so you can come back to them. Your password is stored only as a
            hash, which can&apos;t be read back.
          </p>
          <p>
            Two things keep you logged in: a short-lived token in the page&apos;s memory,
            and a cookie that page scripts can&apos;t read.
          </p>
          <p>
            To stop abuse, sign-ups and password emails are counted per internet address
            for up to a day. We store a scrambled form of the address for this, not the
            address itself.
          </p>
        </section>
        <section>
          <h2>When a post is written</h2>
          <p>
            A topic typed on the home page stays in that browser tab until your workspace
            opens. Nothing is sent until you ask for questions or a draft.
          </p>
          <p>
            Then your topic, your answers and, for a rewrite, your post go to the AI
            service. Google Gemini is the main one. Groq can take over when Gemini
            isn&apos;t available.
          </p>
          <p>
            The AI service works out which country your readers are in from your topic and
            your browser&apos;s time zone. The time zone is not saved.
          </p>
          <p>
            Your topic and the pages found for it stay in the server&apos;s memory for up
            to six hours, so trying again doesn&apos;t repeat the search. The list of
            sources is saved with your post.
          </p>
        </section>
        <section>
          <h2>If you speak an answer</h2>
          <p>
            Your browser turns your voice into text, and SearchScribe receives only the
            text. Some browsers, Chrome among them, send the sound to their own servers to
            do this. Type the answer if you don&apos;t want that.
          </p>
        </section>
        <section>
          <h2>Photos</h2>
          <p>
            A photo you pick is saved with the post: its title, creator, licence, links
            and your alt text. The picture itself loads from Wikimedia, here and in the
            HTML you download, so Wikimedia sees the visitors of your blog too.
          </p>
        </section>
        <section>
          <h2>Google login</h2>
          <p>
            SearchScribe receives your verified email, your name and a Google account
            number. It can&apos;t see your Gmail or Google Drive. To link Google to an
            account that has a password, you enter the password first.
          </p>
        </section>
        <section>
          <h2>Emails</h2>
          <p>
            Resend sends verification, password reset and password change emails, so it
            handles the link inside them. We keep only a hash of that link, and opens and
            clicks are not tracked. You won&apos;t get marketing emails.
          </p>
        </section>
        <section>
          <h2>Error reports</h2>
          <p>
            When something breaks, Sentry receives the error, your browser type, the
            address of the page and which buttons were clicked just before, without their
            names. Screens are never recorded.
          </p>
        </section>
        <section>
          <h2>What you can&apos;t do yet</h2>
          <p>
            You can&apos;t delete your account or download everything at once by yourself,
            and there is no fixed date after which old data is removed. Both downloads and
            account deletion are planned.
          </p>
          <p>
            The code is public, so you can check all of this or ask about it{" "}
            <a
              className="poster-link"
              href="https://github.com/abhay-yemekar/SearchScribe_AI_Studio"
              target="_blank"
              rel="noopener noreferrer"
            >
              on GitHub
            </a>
            .
          </p>
        </section>
      </div>
    </SitePage>
  );
}
