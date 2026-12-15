## Receding cards receive higher stacking levels as they get farther away
- where: src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)
- scenario: Open Receding Row with its initial five cards and fade from front → the first card has depth 0, opacity 1 and z 0, while the farthest card has depth 1, opacity 0.2 and z 100. The placement output stacks the farthest card above the nearest one, the opposite of the depth the story claims to encode. The current nonoverlapping row masks the reversed stacking.
- evidence: read
- severity: low
- fix: src/react/stories/Channels.stories.tsx
- size: line
- cause: depth used directly as stacking level
- confidence: sure

## Resizing the sidebar can make the main drop target disappear
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: With Files, Editor and Terminal still in their starting locations, focus the workspace seam and press End → the sidebar takes all 712 available pixels because Main has a zero minimum. Main still owns Editor and Terminal, but its zero-width wrapper clips both and gives Files no usable drop target. The story gives the occupied sidebar a minimum to preserve its drag source. The occupied main column also needs a minimum to preserve the destination and its own drag sources.
- evidence: read
- severity: low
- fix: src/react/stories/CollapsePolicy.stories.tsx
- size: line
- cause: minimum width applied only to the sidebar
- confidence: sure

## Vertical overflow creates horizontal scrolling in the content-sized dock
- where: src/react/stories/ContentSizing.stories.tsx:86 (ContentSizedDock)
- scenario: On a system with non-overlay scrollbars, add rows until the dock scrolls vertically → the scrollbar consumes part of the 260px scrollport, but the story forces the inner container and its layout to stay 260px wide. The right edge of the palettes and their seams now requires horizontal scrolling even though only their heights grew. The layout should use the available scrollport width.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: function
- cause: fixed viewport width bypasses scrollport measurement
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
