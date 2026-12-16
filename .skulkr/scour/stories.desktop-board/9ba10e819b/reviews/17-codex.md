## Zoom leaves fully covered move and resize handles in the tab order
- where: src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout)
- scenario: Zoom mail to cover the desktop, then tab through the desktop. The filter removes the covered Close, Minimize, and Zoom buttons for notes and palette, but retains their fully covered title-band and resize handles. These handles remain keyboard stops and can move or resize a window the user cannot see.
- evidence: read
- severity: medium
- size: function
- cause: occlusion filtering only applies to click affordances
- confidence: sure

## A drop on Front's painted title bar can enter Back
- where: src/react/stories/DesktopOverlap.stories.tsx:84 (CHROME strip-window)
- scenario: Drag a Tray pane to desktop-relative (200, 110). Front's title bar is painted there over Back's body, but only the bodies register as targets. The cursor is inside Back's target and outside Front's, so the drop enters Back even though the story says the painted top window gets it.
- evidence: read
- severity: medium
- size: function
- cause: window drop targets omit the title bars
- confidence: sure

## A tapped aura takes a different footprint in the drop preview and on the host
- where: src/react/stories/ExoticBoard.stories.tsx:83 (auraPreviewItem)
- scenario: Turn the opening-hand aura a quarter, tap enough lands to pay for it, then drag it onto a friendly unit. The preview changes the card to a 20×26 chip but retains its quarter-turn, so strip lays out a 26×20 footprint. On release the resting AuraSlot draws a 20×26 upright tab. The tab changes orientation and can shift its neighbors even though the preview was already drawing chips.
- evidence: read
- severity: low
- size: function
- cause: live chip layout preserves a rotation the resting renderer ignores
- confidence: sure

## Crowded bands change scale when a previewed card is dropped
- where: src/react/stories/ExoticBoard.stories.tsx:825 (Band)
- scenario: Fill Your lands with 16 visible cards, then hover another affordable card over that row. Its insertion preview uses the fixed logical viewport for 16 cards, roughly 710 pixels wide. The move increments the count, widening the logical viewport to roughly 744 pixels even though the displayed frame stays the same. The fit shrinks and repositions the existing cards and the arrival at release, so the preview shows a different layout.
- evidence: read
- severity: low
- size: function
- cause: fitted viewport counts committed children only
- confidence: likely

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 4 -->
