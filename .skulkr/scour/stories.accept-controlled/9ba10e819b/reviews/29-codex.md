## The controlled placement story rounds away part of the width it accepts
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: Leave commit checked and move the seam 0.4 CSS pixels to the right after the drag has started, for example with fractional pointer coordinates at browser zoom. A proposed width of 220.4 is shown as 220 and committed as 220, so the seam stays at its old position even though the story says the host writes the width it was handed.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: rounding the proposed width before storing it and displaying it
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
