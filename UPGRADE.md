# CodeCrown upgrade

## Phase 1 — Foundation complete

- Extended the palette and shadow tokens with type, spacing, easing and duration scales.
- Consolidated scroll updates and canvas embers into one frame scheduler. Continuous frames stop outside the hero, in hidden tabs and under reduced motion. Section and army reveals leave content visible by default.
- Added a progress line, current-section underline and persistent gold Enlist link. Navigation collapses below 1200px.
- Set the year through `eventYear` and the date through the existing `date` in config.js. The date remains unannounced. Lossless WebP logo copies match the original RGBA pixels.

### Verification

- Headless Chrome screenshots at 360, 768, 1199, 1200, 1440 and 1920px. No horizontal page overflow or console errors. Fixed mobile menu sizing and short touch targets. Checked Escape focus return, active navigation through all sections and reduced motion with zero running animations.
- Initial resources including fonts measured at most 1.18 MB. Physical phone frame rate remains unmeasured.
- Mocked registration rejection and success, plus sealed, loading, error and empty standings. No live Sheet requests. Code.gs and rule text unchanged.

## Phase 2 — Living kingdom complete

- Added a slow push-in, pointer parallax, drifting mist, occasional birds and flickering torch and window light. The existing canvas and frame loop follow separate coordinates for each painting. Adjusted portrait framing to keep the skyline clear of the buttons.
- Added a one-time gold shimmer. Enter the Kingdom uses native smooth scrolling to Armies and moves immediately with reduced motion.
- The countdown appears only for future ISO dates in `config.date`. Date-only values start at midnight in India. Timestamps without a timezone also use India time. The configured date remains unannounced.

### Verification

- Checked Chrome screenshots at 360, 768, 1440 and 1920px plus short phone and landscape layouts. Sampled canvas lights at painted locations in all four required widths. No horizontal overflow or console errors.
- Verified keyboard navigation to Armies, pointer movement, one shimmer across scrolling and orientation changes, and zero running animations under reduced motion. Mocked API requests and checked unannounced, invalid, past and future dates without touching the Sheet.
- Initial resources peaked at 1.19 MB including fonts. Physical phone frame rate remains unmeasured.

## Phase 3 — Armies and Trophy Road complete

- Added rippling standards, silhouetted ranks, a forked lightning seam and scroll entrances around the existing crests. Both armies respond to hover, tap and keyboard selection. The layout stacks on phones. No faceoff.webp was present.
- Created four original inline SVG scenes with torchlight, clashing sparks, forge fire and golden rays. Preserved every arena name, round, time, description and point value.
- The rail draws with scrolling. The counter holds 10, 25, 45 and 100 at the corresponding markers and reverses on the way back. Reduced motion shows the complete road and total.

### Verification

- Headless Chrome screenshots at 360, 768, 1440 and 1920px. Confirmed all marker totals, reverse scrolling from 100 to 25, keyboard selection, hover, emulated touch, off-screen banner pause and zero animations with reduced motion.
- No horizontal page overflow or console errors. Initial resources peaked at 1.19 MB including fonts. Physical phone frame rate remains unmeasured. Sheet responses were mocked.

### Arena artwork revision before Phase 4

- Replaced the four SVG scenes with lazy-loaded WebP copies of the supplied PNGs. Cropped the right edge to exclude all visible sparkle marks, keeping the PNGs unchanged. The 1184 × 756 copies range from 129,366 to 141,510 bytes.
- Aligned subtle light and spark effects to each painting. Enlarged descriptions and kept times and points in the round labels and badges, including the 25 + 30 split.
- Chrome checked all four images at 360, 768, 1440 and 1920px with mocked Sheet responses. Reviewed phone and desktop screenshots. No overflow or console errors. Reduced motion stopped the effects.

### Horizontal arena layout

All four pictures now sit beside their titles, including on phones. The landscape frames crop the art and effects together. Chrome verified the layout at 360, 768, 1440 and 1920px without horizontal overflow. Reviewed phone and desktop screenshots.

## Phase 4 — Chests and Laws complete

- Four enamel and brass chests shimmer, shake, lift their lids and burst with light. Each reveals the existing game, instructions and punch shape. The Oracle swirls and remains labelled “Not a game punch”.
- Replaced the tabbed view with three visible stone tablets. Smaller screens stack them and provide jump links. The original 14 rules matched exactly after the change, with 5 Games, 4 Laptop and 5 Honour and Scoring rules before and after.
- Verified in Chrome at 360, 768, 1440 and 1920px with mocked API responses. Reviewed phone and desktop screenshots. Tested keyboard, touch, rapid toggles, jump-link focus and reduced motion. No overflow or console errors. Initial resources peaked at 1.18 MB. Physical phone frame rate remains unmeasured.

## Phase 5 — Enlist, Hall of Glory and Coronation complete

- Added field-level validation, focus on errors, duplicate feedback and a wax seal while sending. A successful HTTP response with `ok: true` opens the victory view with a local confirmation message. Year selection retains the crimson and sapphire banners.
- Scores count up through the shared motion loop. Banner positions animate on refresh for unique public names within each category. The public feed has no stable identifier, so repeated names sort without a position animation. Phone rows show all four rounds and the total without horizontal scrolling. Preserved 3/2/1 crowns and the top-player averages used by the tug of war.
- Updated all four silhouettes and spotlights. A configured winner with a name and photo triggers curtains, a crown drop and confetti on first view. The closing question and Join link remain in place.
- Chrome checks at 360, 768, 1440 and 1920px passed without overflow or console errors. Reviewed phone and desktop screenshots. Mocked validation, both duplicates, successful and closed registration, sealed/loading/error/empty/live standings, ranking changes, tab navigation and a winner preview. Reduced motion showed zero animations. Initial resources peaked at 1.19 MB. Physical phone frame rate remains unmeasured.
- No live Sheet requests, winner entries or changes to Code.gs.

Phase 6 remains pending.
