## Imperative story roots stay mounted and cannot be hidden
- where: src/react/stories/CanvasHost.stories.tsx:26 (makeStore)
- scenario: The canvas story registers scene and shows each tile, leaving scene in the mounted lifecycle. Its direct Container renders the tiles anyway, so the omission is invisible on load. Calling the documented hideNode operation on that displayed scene returns early because scene was never visible, and the canvas stays on screen. The same seed sequence leaves dock and note-row mounted in the content sizing stories.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: line
- cause: missing showNode calls for store-created roots
- confidence: sure

## The controlled placement story rounds away fractional seam proposals
- where: src/react/stories/Controlled.stories.tsx:73 (Placement)
- scenario: Drag the seam at 125% browser zoom so a pointer sample proposes a fractional CSS-pixel width such as 220.8px. With commit enabled, the story displays and writes 221px. With commit disabled, the same rounded display conceals the proposed fraction. The story promises to show and commit the width handed back by the seam, and strip supports fractional widths.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounding before displaying and storing the proposed width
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

<!-- done: 2 findings, files read: 8 -->
