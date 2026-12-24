# SearchScribe visual system

Two looks are in use while the site moves from one to the other.

## Poster (home, login and recovery, workspace, Your story, account)

Flat color blocks and heavy condensed type. The tokens and shared classes are in
`frontend/app/poster.css`; a page opts in with the `.poster` class.

- **Color:** red #d63312, deep red #b3270b, sky #b9e1ff, yellow #ffc727, pink #ffc9dc,
  navy #17205c for text and buttons, mist #eef1fb for fields. White text goes on red and
  navy only. Sky marks the writer's own lines (`.own-line`), and pink holds sources and
  problems. Light theme only for now.
- **Type:** Bricolage Grotesque in every role. Titles are 800 weight at 78 to 80% width with
  tight leading; text is 16 to 19px at normal width.
- **Shape:** square corners, 2px navy rules between rows, no shadows, no gradients, no
  cards inside cards. One block per idea, edge to edge.
- **Art:** `components/poster/PosterArt.tsx`, a page under a magnifying glass. It is decorative
  and hidden from assistive technology.
- **Words:** sentence case, plain verbs, "log in" and "post". An error says what happened and
  what to do. Controls are only shown when something real stands behind them.
- **Home page:** the topic field is on the first screen of a phone. A sample is labelled as
  one, and its facts and sources are real. What works and what is next come from
  `lib/feature-status.ts`.

## Earlier look (features, how it works, example, privacy)

The sections below describe these pages until they move.

### Identity

SearchScribe AI: an open-source writing studio. The bracketed S and caret express a thought entering an editorial workspace. See brand.md for concepts and assets.

- Paper #f6f4ed, surface #fffef9, ink #17252b, muted #626b6c, rule #d6d8cf.
- Citron #e0f06b is a small editorial highlight: cursor, selected voice and final action. Do not use it for low-contrast text on paper.
- Dark marketing theme uses ink canvas #17252b, surface #21333a, text #f6f4ed, muted #bac5c1, rule #415259. It is explicitly switchable, not a blanket color inversion. Studio stays light and calm in this release.
- Manrope for navigation/headlines/UI, DM Serif Display italic for human emphasis and article examples, IBM Plex Mono for numbers/labels. next/font self-hosts build-fetched fonts; no runtime Google Fonts request.

### Layout

1440px maximum content width with 48px desktop / 20–24px narrow gutters. Fluid display type, prominent hierarchy, thin rules, numbered sections and generous spacing. Marketing uses asymmetry and illustrative document layers; forms preserve conventional readable controls. No gratuitous card repetition.

### Motion

Single cubic-bezier(.22,1,.36,1) easing. Interactions ~250ms, entry ~700ms. Native IntersectionObserver reveals leave content visible without JavaScript. All custom animation/transition stops with prefers-reduced-motion.

### Honest product content

Google and password login are deployed; real identity linking still needs production verification. The demo/voice text is prewritten, makes no AI calls, and does not claim research. Research/photos/recovery/quotas/fallback/Markdown remain explicitly in development. No fake testimonials, user totals, quality scores, live metrics or invented citations. MIT license and HTML ownership claims come from the repository.

### Acceptance

Check actual 390px viewport for no horizontal overflow and functional menu. Keyboard: visible focus, Escape closes menu, mobile article focus trap. Test Website↔Open workspace session continuity, existing generation/edit/SEO/version/HTML paths and logout protection. Inspect light/dark surfaces plus reduced-motion static flow. Record actual results separately; a Lighthouse90 target is not a claimed measured score.
