## Accept and reject hover feedback relies on color alone
- where: src/react/stories/AcceptPolicy.stories.tsx:132 (AcceptZone)
- scenario: Drag Palette over Panels only, then compare with dragging Alpha over the same target. The frame changes to a solid border in both cases, and only its colors distinguish refusal from acceptance. A visitor who cannot distinguish those colors cannot read the verdict before release. Show the accepted or refused state as text or a distinct symbol as well.
- evidence: read
- severity: low
- fix: src/react/stories/accept-policy.css
- size: function
- cause: identical border treatment for both verdicts
- confidence: sure

## The controlled placement example rounds away fractional resize proposals
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: On a zoomed browser that reports fractional CSS-pixel pointer coordinates, drag the seam from 220px to a proposed 220.4px with commit checked. The host rounds the proposal back to 220px, so the pane does not move even though the story says the host writes the width it was handed. The proposal readout also rounds to 220, hiding the difference.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: rounding the controlled value before storing it
- confidence: likely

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
