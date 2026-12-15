## A fixed-height palette can paint over the next palette
- where: src/react/stories/ContentSizing.stories.tsx:64 (ContentSizedDock)
- scenario: Drag the first gutter upward or press Home on it, then add rows to Palette 1. The fixed placement keeps its height and Palette 2 starts immediately below that height plus the gap, but Palette 1's auto-height chrome keeps painting past its placement into Palette 2's space. Its visible contents should stay within the pane while the measurement box still reports its full natural height for release.
- evidence: read
- severity: medium
- fix: src/react/stories/content-sizing.css
- size: line
- cause: pane chrome has no clipping boundary at the assigned height
- confidence: sure

## An empty sidebar can be resized below the width needed to show a returning pane
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: Choose stay, move Files to Main, squeeze the empty sidebar to 16px with the seam, and drop Files back on the sidebar. The story accepts the drop and reinstates the 72px occupied hint, but the explicit 16px width survives the drop and strip honors an explicit width below its hint. The nested strip's 8px padding on each side leaves no width for Files, so it disappears until the sidebar is widened again. The demo should keep a populated sidebar usable when a drop refills it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the story removes its resize floor while empty and relies on a hint to correct the stored pixel width on refill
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
