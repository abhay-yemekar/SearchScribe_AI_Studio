# SearchScribe AI identity

The product name is **SearchScribe AI**. `searchscribe-ai` is the URL/repository slug,
not the displayed wordmark. The identity describes a writing tool with editorial
control: it should look useful, precise, and recognizable without a technology mascot.

## Symbol explorations

The three original options live in `frontend/public/brand/options/`:

1. **Editorial bracket**: a geometric S enclosed by two brackets, with a separate
   writing caret. It joins the input field with the resulting structured draft.
2. **Draft fold**: an S on a folded page. Clear at large sizes, but less distinctive
   and less legible at favicon scale.
3. **Query cursor**: an input chevron, S, and baseline. More terminal-like than the
   intended writing studio.

**Option 01 is the final.** The brackets create a recognizable silhouette at small
sizes; the S retains the name's initial; the caret suggests work in progress. No
feather, generic search lens, copied reference-site asset, or external image is used.

## Color and lettering

- Navy `#17205c` is the mark and type color on white, yellow, sky and pink.
- White is used for the mark on navy and red.
- Yellow `#ffc727` is the ground of the browser icon and app icons, so they stay
  recognizable on both light and dark tabs.
- The wordmark is Bricolage Grotesque at 800 weight and 85% width; `AI` is lighter.

Keep at least one S stroke of clear space around the mark. The wordmark SVGs in
`frontend/public/brand/` and the email wordmark still have the earlier lettering and ink
`#17252b`; they change together with the emails.

## Integration

`frontend/components/brand/BrandLogo.tsx` exports a server-compatible component with
`compact?: boolean` and `className?: string`. Place it inside a home link. Its SVG
is decorative; the visible wordmark or compact screen-reader text supplies the
accessible product name. Add “home” to the surrounding link if helpful.

The classes `brand-logo`, `brand-symbol`, `brand-wordmark` and `brand-ai` are the
styling hooks.

## Delivered assets

- Transparent mark and outlined wordmark SVGs, with light/dark variants.
- Yellow app icon SVG, 16/32 px favicon PNGs, a 512 px PNG and a 180 px touch icon.
- `frontend/app/icon.svg` for automatic Next.js favicon metadata.
- `frontend/app/opengraph-image.png` with `opengraph-image.alt.txt`: the 1200 × 630 share
  picture, drawn with the site's own font and art. `public/brand/open-graph.png` is the same
  picture for GitHub.

Source geometry is intentionally simple. Use the SVG assets for publication;
do not upscale a small favicon to create a wordmark.
