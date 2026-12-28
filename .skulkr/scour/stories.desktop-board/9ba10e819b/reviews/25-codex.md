## Closing a window can strand focus on the page
- where: src/react/stories/DesktopControls.stories.tsx:233 (ControlsDesktop)
- scenario: Focus Notes' title-band move control, then activate its Close button without moving focus, as a programmatic button click does. In Hide or Unregister mode the story removes the focused title-band control along with the window. It skips the handoff because the active element was a move control, so focus falls back to the page even though Reopen notes is now available.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: focus handoff checks the close button instead of the closing window's focus ownership
- confidence: sure

## The empty top of the hand dock covers the bottom of the land row
- where: src/react/stories/ExoticBoard.stories.tsx:986 (YourHand)
- scenario: On a tall board where the land row is near its designed height, try to grab an upright land at the bottom of its visible face. The hand reserves 216px in the layout, but its pointer-active 216px dock is anchored 22px above the floor. The dock extends past the 6px inter-band gap and the tableau's bottom padding, so its empty upper strip can intercept the press over the bottom of the land card. Only the hand's exposed cards and its own band should intercept table input.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-board.css
- size: function
- cause: the dock's visual clearance also shifts its pointer-active box
- confidence: likely

## Dragging an aura discards the host's visible tab scroll for the duration of the drag
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Attach enough auras to a unit for its tab strip to overflow, scroll right to the last tabs, then drag an aura over the unit. The resting strip unmounts and the live layout starts at the left with no scroll element or carried offset. Tabs that were visible can disappear while the drop index is computed against the newly positioned tabs. The saved offset is applied only when the resting strip comes back.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: separate resting and live strips share only the resting strip's scroll restoration
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx
<!-- done: 3 findings, files read: 4 -->
