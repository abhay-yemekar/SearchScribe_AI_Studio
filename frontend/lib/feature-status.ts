/**
 * The one list the public pages use to say what is shipped and what is next.
 * Update it in the same PR that ships or plans a feature, so the website never
 * describes a shipped feature as "in development" (or the reverse).
 */
export type FeatureNote = { name: string; detail: string };

export const AVAILABLE: FeatureNote[] = [
  {
    name: "First drafts",
    detail: "A topic becomes a post with headings, a title and search details.",
  },
  {
    name: "Your story",
    detail:
      "Answer three questions about your own experience, by typing or speaking, in any language. Your draft is built around the answers, in English, Hinglish or Hindi, and the lines that came from you are marked.",
  },
  {
    name: "Web research",
    detail:
      "Reads whole web pages, searches official sites separately, and prefers pages about your country. Sources are listed with links and dates. A draft without any is marked Unresearched.",
  },
  {
    name: "Editing",
    detail:
      "Change any line, and the title and description that search engines show. Unsaved text is never dropped without asking.",
  },
  {
    name: "Rewrites and history",
    detail:
      "Six styles, from professional to Gen Z. Every save is a version you can go back to.",
  },
  {
    name: "Credited photos",
    detail:
      "Search Wikimedia Commons for a cover and for each section. The creator, licence and link stay with the photo, and you write the alt text.",
  },
  {
    name: "HTML and Markdown export",
    detail:
      "Download the post with its sources and photo credits, ready for WordPress, Blogger or any other site.",
  },
  {
    name: "Password and Google login",
    detail:
      "Use either. An account with a password can add Google later, and the other way round.",
  },
  {
    name: "Account security",
    detail:
      "Verify your email, reset a forgotten password by email, and change your name or password on the account page.",
  },
  {
    name: "Daily limits and safe retries",
    detail:
      "The account page shows how many drafts are left today. If your connection drops while one is written, you can pick it up without using another.",
  },
];

export const NEXT: FeatureNote[] = [
  {
    name: "Progress while it drafts",
    detail:
      "See each stage while the draft is written, and close the page without losing it.",
  },
  {
    name: "Account export and deletion",
    detail: "Download everything you wrote, and delete your account yourself.",
  },
  {
    name: "Check a sentence against its source",
    detail:
      "Click a sentence to read the passage behind it. Lines without one are marked.",
  },
];
