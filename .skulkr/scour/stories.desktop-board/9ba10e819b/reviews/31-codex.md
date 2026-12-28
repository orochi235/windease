## Moving a window past the top or left moves the other windows in Drop on Top
- where: src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)
- scenario: Drag Back's title bar up from y=16 so the window has a negative y. The unclamped desktop reports leading overflow, and Container applies that extent as a top margin even without a scroll wrapper. Front and Tray move down, and part of Back's movement is canceled by the margin. The other windows and their drop bounds should stay where they were while Back moves.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopOverlap.stories.tsx
- size: line
- cause: scroll overflow without a scroller
- confidence: sure

## An aura drag resets the visible tab range during insertion
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Attach enough auras to a unit that its resting tab row scrolls. Scroll to the last tabs and drag another aura onto the unit. The live Container replaces the resting row and lays the tabs out from the beginning. Its drop resolver uses those new tab midpoints and has no scroll element to pan through the overflow. The last tabs that were in view before the drag can no longer be targeted where they were shown. The story only reapplies the saved scroll after the drag.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/exotic-board.css
- size: design
- cause: distinct resting and live scroll surfaces
- confidence: sure

## Canceling an attached-aura drag drops focus from the original tab
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Focus an aura tab attached to a unit on your field, start dragging that tab, then cancel with Escape. The source unit qualifies as an aura target, so AuraSlot unmounts the focused resting button when the drag starts. On cancellation it mounts a fresh resting button and restores only scrollLeft. Focus does not return to the original tab even though the aura never moved.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: focused tab unmounted during drag
- confidence: likely

## A dragged window can cover the Drop on Top instructions
- where: src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)
- scenario: Drag the Tray's title down past the 400px desktop and release over the instructions. The desktop configuration applies no clamp and its Container has no clipped frame, so the window and its panes cover the instructions. The title should remain inside the demo.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopOverlap.stories.tsx
- size: line
- cause: no window drag clamp
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 4 -->
