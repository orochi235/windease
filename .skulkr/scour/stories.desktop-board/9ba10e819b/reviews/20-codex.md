## Overlap story enables title-bar dragging without rendering the drag handles
- where: src/react/stories/DesktopOverlap.stories.tsx:101 (DropOnTop)
- scenario: Drag Back or Front by its title bar → the window stays in place because the desktop's configured title-band drag affordances are never mounted. The story should render them so users can reposition the overlapping windows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing affordances prop
- confidence: sure

## Covered desktop move and resize handles stay in the tab order
- where: src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout)
- scenario: Zoom Mail to cover Notes and Palette completely, then Tab through the desktop → the covered windows' close, minimize and zoom controls are filtered, but their title drag and resize affordances remain keyboard targets behind Mail. A keyboard user can focus and manipulate windows they cannot see. Fully covered move and resize handles should leave the tab order along with the click controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occlusion filter only checks click affordances
- confidence: sure

## Returning an attached aura to the hand previews a tab-sized gap
- where: src/react/stories/ExoticBoard.stories.tsx:123 (STRATEGIES.hand)
- scenario: Attach an aura, then drag the tab back into Your hand → the hand's live insertion layout uses the 20×26 size and aspect from the attached tab. On release the move listener restores full card hints, so the fan jumps from a tab-sized opening to a card-sized opening. The insertion preview should reserve the returned card's footprint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination size applied only after the return move
- confidence: sure

## Aura insertion uses the wrong screen axis on a turned unit
- where: src/react/stories/ExoticBoard.stories.tsx:693 (AuraSlot)
- scenario: Attach an aura to a unit, turn the unit a quarter, then drag another aura over it. The existing tab now runs along the unit's vertical edge, but the live target still splits before and after at a screen-X midpoint. Moving the pointer up or down past the tab cannot choose the two sides at the same X position. The insertion should follow the unit's rotated local row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local horizontal axis used for screen-space insertion
- confidence: sure

## A swipe on an attached aura cannot scroll the page
- where: src/react/stories/ExoticBoard.stories.tsx:761 (AuraTab)
- scenario: On a touch device, swipe vertically starting on an aura attached to a unit in Your units → the aura handle waits for a hold, but the containing unit's whole-card reorder wrapper applies touch-action: none, so the page cannot pan either. The host and tab should agree on a touch policy that leaves a quick swipe to the page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: containing reorder wrapper overrides the nested hold gesture's scroll policy
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 5 findings, files read: 4 -->
