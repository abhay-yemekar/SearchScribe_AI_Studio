# SearchScribe visual system

One look, called Poster, covers every page: flat color blocks and heavy condensed type.
The tokens and shared classes are in `frontend/app/poster.css`; a page opts in with the
`.poster` class.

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
- **Public pages:** `components/poster/SitePage.tsx` is the frame (skip link, header, footer,
  closing block). `/how-it-works` shows four steps with pictures of the real workspace from
  `app/how-it-works/pictures/`, then the feature list; `/features` redirects there. `/example` shows an
  unedited draft from `lib/example-post.json` through the workspace's own post view, says that
  the visit is invented, and lists what to check before posting. Never touch up that draft:
  make a new one instead.
- **Not found and errors:** `app/not-found.tsx`, `app/error.tsx` for one page, and
  `app/global-error.tsx`, which carries its own styles because the layout is gone.

Emails and downloaded HTML still use the earlier colors.
