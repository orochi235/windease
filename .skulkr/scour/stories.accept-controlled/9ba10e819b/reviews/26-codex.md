## The controlled placement story rounds the width before writing it back
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: With “commit what the seam proposes” checked, drag at a browser zoom that delivers fractional CSS-pixel pointer coordinates. A proposed width of 220.4px is displayed as 220 and committed as 220px, so the first movement can appear to do nothing. The story promises to write the width it was handed and should preserve that width in host state.
- evidence: read
- severity: low
- fix: src/react/stories/Controlled.stories.tsx
- size: line
- cause: display rounding used for committed width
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

<!-- done: 1 findings, files read: 8 -->
