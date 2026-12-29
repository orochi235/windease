## Google Keep cards capture touch swipes needed to scroll the notes
- where: src/nuts/pack-scenarios/presets/feeds.ts:69 (googleKeep)
- scenario: Open the Google Keep preset on a touchscreen and swipe vertically with a finger starting on a note. The 4,000px checklist and later notes extend below the scroll viewport, but a swipe starting on a card starts a reorder gesture instead of scrolling to the rest of the feed. The preset should allow touch scrolling over notes while retaining a way to reorder them.
- evidence: read
- severity: medium
- size: line
- cause: whole-card reorder enabled without a touch scroll mode
- confidence: sure

## Settings rows display disclosure chevrons without a disclosure action
- where: src/nuts/pack-scenarios/pathological.ts:36 (SETTINGS_CSS)
- scenario: Select the Settings list preset and tap the visible chevron at the right of any row. The story renders a static pack box and the chevron is CSS-generated, so no settings page or details open. The row should omit the disclosure indicator unless it provides that action.
- evidence: read
- severity: low
- size: line
- cause: decorative CSS presents a navigation affordance
- confidence: sure

## Files read

src/nuts/pack-scenarios/all.ts
src/nuts/pack-scenarios/catalog.ts
src/nuts/pack-scenarios/heavy.ts
src/nuts/pack-scenarios/helpers.ts
src/nuts/pack-scenarios/index.ts
src/nuts/pack-scenarios/pathological.ts
src/nuts/pack-scenarios/presets/atlases.ts
src/nuts/pack-scenarios/presets/cargo.ts
src/nuts/pack-scenarios/presets/feeds.ts
src/nuts/pack-scenarios/presets/glyphs.ts
src/nuts/pack-scenarios/presets/index.ts
src/nuts/pack-scenarios/presets/justified.ts
src/nuts/pack-scenarios/presets/pages.ts
src/nuts/pack-scenarios/strategies.ts
<!-- done: 2 findings, files read: 14 -->
