import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "./page";
import ExamplePage from "./example/page";
import HowItWorksPage from "./how-it-works/page";
import PrivacyPage from "./privacy/page";
import nextConfig from "../next.config.mjs";
import example from "@/lib/example-post.json";
import { AVAILABLE, NEXT } from "@/lib/feature-status";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/auth/useSession", () => ({ useSession: () => ({ user: null }) }));

function text(page: () => React.ReactNode): string {
  return renderToString(page())
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

const pages = {
  home: HomePage,
  "how-it-works": HowItWorksPage,
  example: ExamplePage,
  privacy: PrivacyPage,
};

describe("public pages describe what is shipped", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
  });

  it.each(Object.entries(pages))("%s has no stale shipped-status claims", (_, page) => {
    const copy = text(page);
    for (const stale of [
      /photo suggestions are (still )?in development/i,
      /password-reset emails are still in development/i,
      /neither step is shipped/i,
      /traceable research and credited photo selection are in development/i,
      /research citations and photo suggestions are still in development/i,
      /brevo/i,
    ]) {
      expect(copy).not.toMatch(stale);
    }
  });

  it("lists photos, research and safe retries as available, from one source", () => {
    const names = AVAILABLE.map((feature) => feature.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "Web research",
        "Credited photos",
        "Daily limits and safe retries",
      ]),
    );
    for (const page of [HomePage, HowItWorksPage]) {
      const [today, next] = text(page).split("Works today")[1].split("Coming next");
      for (const feature of AVAILABLE) expect(today).toContain(feature.name);
      for (const feature of NEXT) expect(next).toContain(feature.name);
    }
  });

  it("sends old links to the features page to its new home", async () => {
    expect(await nextConfig.redirects!()).toContainEqual({
      source: "/features",
      destination: "/how-it-works",
      permanent: true,
    });
  });

  it("shows the example draft whole, with the writer's answers and every source", () => {
    const copy = text(ExamplePage).replace(/\s/g, "");
    const parts = [
      example.title,
      example.introduction,
      example.conclusion,
      ...example.sections.flatMap((part) => [part.heading, ...part.paragraphs]),
      ...example.story.answers.map((item) => item.answer),
      ...example.research.sources.map((source) => source.title),
    ];
    for (const part of parts) expect(copy).toContain(part.replace(/\s/g, ""));
    expect(copy).toContain("Thevisitisinventedforthispage.");
  });

  it("names the services that actually handle email and photos", () => {
    const privacy = text(PrivacyPage);
    expect(privacy).toContain("Resend sends verification");
    expect(privacy).toContain("Wikimedia Commons");
  });

  it("names every other service that receives something", () => {
    const privacy = text(PrivacyPage);
    for (const name of [
      "Google Gemini",
      "Groq",
      "Tavily",
      "Sentry",
      "Vercel",
      "Render",
      "Neon",
      "send the sound to their own servers",
    ])
      expect(privacy).toContain(name);
  });
});
