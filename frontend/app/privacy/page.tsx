import type { Metadata } from "next";
import SiteChrome from "@/components/marketing/SiteChrome";
import PageHeading from "@/components/marketing/PageHeading";

export const metadata: Metadata = {
  title: "Privacy | SearchScribe",
  description: "What the SearchScribe beta stores and where to find its implementation.",
};

export default function PrivacyPage() {
  return (
    <SiteChrome>
      <PageHeading
        eyebrow="Privacy information"
        title="Know what your workspace keeps."
        description="SearchScribe is a beta writing workspace. Here is what it stores and which services support it."
      />
      <div className="mx-auto max-w-3xl space-y-10 px-5 py-16 sm:px-8">
        <section>
          <h2 className="font-serif text-3xl">Account and articles</h2>
          <p className="mt-3 leading-8 text-slate-600">
            The application stores your account details, article content, SEO fields, and
            version history in its database so you can return to your work. Passwords are
            stored as hashes, not readable passwords.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-3xl">Optional Google sign-in</h2>
          <p className="mt-3 leading-8 text-slate-600">
            If you choose Google sign-in, SearchScribe receives your verified email, name,
            and stable Google account identifier to create or identify your account. It
            does not request access to Gmail or Google Drive. Linking Google to an
            existing password account requires your password and an explicit linking
            action.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-3xl">Sessions and generation</h2>
          <p className="mt-3 leading-8 text-slate-600">
            A short-lived access token and an HttpOnly refresh cookie keep you signed in.
            A topic you type on the home page stays in that browser tab until your
            workspace opens; it is not sent anywhere before you ask for questions or a
            draft. When you request generation or a rewrite, your topic, your answers to
            Your story questions, or your article content is sent to the configured AI
            provider. Google Gemini is the primary service; Groq can process the same
            request if an optional fallback is enabled and the primary service is
            unavailable. Avoid entering sensitive personal or confidential information.
          </p>
          <p className="mt-3 leading-8 text-slate-600">
            For web research, Tavily receives your topic, up to two search phrases the AI
            provider writes from it, and the country your readers are probably in. The AI
            provider works out that country from your topic and your browser&apos;s time
            zone, which SearchScribe does not save. Your answers to Your story questions
            are not sent to Tavily. Source excerpts are passed to the selected AI provider
            to help write the draft; source links and research dates are saved with your
            article versions and exports. Your topic and the text found for it stay in the
            server&apos;s memory for up to six hours, so trying again does not repeat the
            search. Search results do not establish that every claim is correct or that
            coverage is complete.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-3xl">Account emails</h2>
          <p className="mt-3 leading-8 text-slate-600">
            Resend sends verification, password reset, and password-change emails. It
            receives your email address, name, and the security message, including any
            single-use verification or reset link or code. SearchScribe stores only hashes
            of these secrets, and open and click tracking is turned off for these emails.
            Resend still processes email contents and delivery records. Do not share your
            security links or codes. Account emails do not subscribe you to a marketing
            list.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-3xl">Photos</h2>
          <p className="mt-3 leading-8 text-slate-600">
            When you search for photos, SearchScribe sends your search words to Wikimedia
            Commons. The photo you choose is saved with your article: its title, creator,
            licence, and links, plus the alt text you write. Photos are shown directly
            from Wikimedia&rsquo;s servers, in the workspace and in exported HTML, so
            Wikimedia receives the viewer&rsquo;s IP address and browser details when an
            image loads.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-3xl">Hosting and beta limitations</h2>
          <p className="mt-3 leading-8 text-slate-600">
            Vercel hosts the website, Render runs the API, and Neon stores account and
            article data in Postgres. Self-service account deletion and a published
            retention schedule are not yet available. You can inspect the current
            implementation and raise questions in the{" "}
            <a
              className="underline hover:text-teal-800"
              href="https://github.com/abhay-yemekar/SearchScribe_AI_Studio"
            >
              open-source repository
            </a>
            .
          </p>
        </section>
      </div>
    </SiteChrome>
  );
}
