## Resizing an empty group to zero removes its drop surface
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: Select stay, drag Files into Main, and press Home on the seam. The empty sidebar has a 0px floor, so the seam shrinks it to a line and there is no area to drop Files back into. The same problem affects Main at the other endpoint after moving Editor and Terminal into the sidebar under any policy. Empty groups intended to stay open should keep a usable drop surface. The collapse policy already overrides the width floor when a group should shut.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: drop-target width floor depends on occupancy
- confidence: sure

## Pinned palette content paints outside the resized pane
- where: src/react/stories/ContentSizing.stories.tsx:62 (ContentSizedDock)
- scenario: Press Home on the first separator to pin Palette 1 to its 40px minimum, then add rows to it. Its measurement box and palette still render at their full intrinsic height. The positioned pane wrapper does not clip ordinary placements, and the palette's own overflow rule cannot clip an auto-height box. Its rows extend into the next palette's region, where they can be covered by later panes. Pinning should bound what the pane paints while preserving the intrinsic measurement for release.
- evidence: read
- severity: medium
- fix: src/react/stories/content-sizing.css
- size: line
- cause: clipping is applied to the intrinsic content instead of the sized pane
- confidence: sure

## The announcements story conflates pane selection with keyboard focus
- where: src/react/stories/Announcements.stories.tsx:145 (LiveRegion)
- scenario: In Chromium, select Console and click “move to the other dock.” The model still selects Console and the live region announces the move, but keyboard focus stays on the toolbar button outside FocusProvider. Arrow keys there cannot navigate the panes. The instructions should identify which focus is preserved so keyboard users can interpret the announcement and resume pane navigation.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: story prose conflates store focus with DOM focus
- confidence: sure

## The overlay story gives the wrong reason its labels do not intercept gestures
- where: src/react/stories/AffordanceTuning.stories.tsx:213 (LayoutOverlay)
- scenario: Copy the overlay example and give the status badge a background and position over a seam, without copying the story stylesheet. The badge can receive the pointer press instead of the seam, despite being rendered after the affordance layer. The original labels are transparent to hit testing because their CSS sets pointer-events: none, which the example should identify.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: instructions attribute pointer transparency to render order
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

<!-- done: 4 findings, files read: 8 -->
