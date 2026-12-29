## The split-on-drop story cannot scroll to an offscreen pane during a touch drag
- where: src/react/stories/DropOnEdge.stories.tsx:138 (SplitOnDrop)
- scenario: Open the story at the initial scroll position in a 320px-wide touch viewport. Grab Alpha by its header and drag toward Charlie. The fixed 660px stage leaves Charlie offscreen, the grip suppresses touch panning, and the Container has no scroll ref for edge scrolling. The user must cancel the drag and reposition the page before trying again. The stage should fit the viewport or let an active drag scroll it.
- evidence: read
- severity: low
- fix: src/react/stories/DropOnEdge.stories.tsx, src/react/stories/drop-on-edge.css
- size: function
- cause: fixed-width stage without drag scrolling
- confidence: sure

## A crowded aura row loses its scroll position and scroll access while accepting a drop
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Attach enough auras to a unit to make the tab row overflow, then scroll to the later tabs. Start dragging another aura onto that unit. The resting row is replaced by a full-card target whose layout starts at the first tab and has no scroll binding. The live strip reserves at least 8px per covered tab, so some later midpoints can sit beyond the card. Moving the pointer out toward them leaves the target. The drop view should let the player reach the overflowing insertion positions.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx, src/react/stories/exotic-board.css
- size: function
- cause: scrolling is confined to the resting row
- confidence: likely

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 2 findings, files read: 4 -->
