## Dragging a window past the top or left shifts the entire overlap desktop
- where: src/react/stories/DesktopOverlap.stories.tsx:44 (useOverlapStore)
- scenario: Drag Back's title bar left past the desktop edge. Once Back's x becomes negative, the desktop's left margin increases to compensate. Front and Tray move right even though only Back was dragged. The desktop origin and the stationary windows should stay put.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unclamped desktop without a scroll binding
- confidence: sure

## A crowded live aura row spills onto neighboring cards during a drag
- where: src/react/stories/ExoticBoard.stories.tsx:755 (AuraSlot)
- scenario: Attach twelve auras to one untapped unit, then drag another affordable aura. The resting row scrolls within the card, but the live row has a minimum run of 108 logical pixels before padding, wider than the host's roughly 107-pixel face. The extra tabs paint past the card onto its neighbors and there is no scroller for reaching the end within the host.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: resting scroll container replaced by an unscrolled live layer
- confidence: likely

## Reopening a window can send keyboard focus above the visible page
- where: src/react/stories/DesktopControls.stories.tsx:272 (ControlsDesktop)
- scenario: In a short story viewport, close Notes and scroll down to its Reopen button. Activate it with Enter while the original title bar is above the viewport. Focus moves to the restored Close button without scrolling, so the keyboard user loses sight of the focused control. The handoff should bring the restored control into view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional scroll suppression during focus handoff
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 3 findings, files read: 4 -->
