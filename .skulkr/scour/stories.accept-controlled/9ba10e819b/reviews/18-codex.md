## Refused resize proposals reflect individual pointer events instead of the seam's traveled distance
- where: src/react/stories/Controlled.stories.tsx:75 (Placement)
- scenario: Untick the commit box and drag the seam 80px right in ten 8px moves. The host keeps the width at 220px, so each dispatch adds only its latest 8px delta to 220px and the readout keeps proposing 228px. Moving the same 80px in one event proposes 300px. Continuing the slow drag past the right edge never produces the bound the story describes.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: incremental pointer deltas require the preceding proposal to have landed
- confidence: sure

## The reorder button can drop keyboard focus out of the announcement toolbar
- where: src/react/stories/Announcements.stories.tsx:99 (Controls)
- scenario: Select Console in its initial second position, tab to “send to front,” and press Enter. Moving Console to index 0 immediately disables the button that holds DOM focus. In browsers that blur a newly disabled button, focus falls back to the document because the story never hands it to another toolbar control. The story promises keyboard focus stays with the toolbar after this action.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the action disables its own focused button
- confidence: likely

## Rounding each committed resize can discard slow fractional pointer movement
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: With commit enabled, drag slowly on a high-density touch display sending successive 0.33 CSS px horizontal moves. Each event proposes roughly 220.33px, which the handler rounds back to 220px. The next event starts from that same stored width, so a series of these moves can leave the seam stationary even after the pointer has traveled many pixels.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: rounding each incremental proposal before storing it
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 3 findings, files read: 8 -->
