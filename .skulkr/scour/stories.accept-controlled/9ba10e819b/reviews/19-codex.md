## Keyboard resizing moves overlay labels ahead of the panes they label
- where: src/react/stories/AffordanceTuning.stories.tsx:210 (LayoutOverlay)
- scenario: In Layout Overlay with normal motion enabled, focus the first separator and press Home or End. The overlay labels immediately jump to the new placement coordinates and show the new widths while the panes are still animating to those coordinates for 150 ms. The labels should stay on the panes they describe throughout the resize.
- evidence: read
- severity: low
- size: line
- cause: live placement overlay paired with animated pane placement
- confidence: sure

## Controlled width drops fractional pointer travel
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: At a zoom level where one device pixel is half a CSS pixel, drag the seam left slowly enough to deliver successive −0.5px moves. From 220px the seam proposes 219.5px and the host rounds it back to 220px. The handle advances its last pointer position on every move, so those discarded fractions never accumulate and the pane can stay at 220px while the pointer moves left. Committing the proposed width verbatim would keep the pane with the pointer.
- evidence: read
- severity: low
- size: line
- cause: rounding controlled placement on every pointer update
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
