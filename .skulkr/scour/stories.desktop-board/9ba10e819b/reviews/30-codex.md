## Dragging one window past the desktop origin shifts the other windows
- where: src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)
- scenario: Grab Back's exposed title bar and drag up by 35 px from its initial y of 16 px. The unclamped desktop reports 19 px of leading overflow. With no scroll wrapper, Container turns that overflow into a top margin on the desktop box, shifting Front and Tray down and offsetting Back's movement on screen. Moving Back should leave the stationary windows in place.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: uncontained leading overflow moves the desktop origin
- confidence: sure

## Starting an aura drag resets the visible position of scrolled attachment rows
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Attach enough auras to a unit in a small fitted band that the attachment strip scrolls, then scroll it toward the end and start dragging another affordable aura. The resting strip is replaced by a live Container at scrollLeft 0, so the attachments being viewed jump back to the start during the drag. The saved scroll position is only applied when the resting strip returns, leaving a different set of attachment positions to aim at during insertion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll offset is restored only in the resting renderer
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 2 findings, files read: 4 -->
