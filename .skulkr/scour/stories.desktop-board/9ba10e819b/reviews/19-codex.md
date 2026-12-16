## Zoom leaves covered drag and resize handles in the tab sequence
- where: src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout)
- scenario: Zoom Mail to fill the desktop, then tab through the affordances. The filter removes covered Close, Minimize and Zoom buttons for Notes and Palette, but retains their fully covered title and resize handles as keyboard stops. Tab should reach handles the user can see and operate on the desktop.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopControls.stories.tsx
- size: function
- cause: occlusion filtering only covers click affordances
- confidence: sure

## The overlap story enables window dragging without rendering the drag handles
- where: src/react/stories/DesktopOverlap.stories.tsx:101 (DropOnTop)
- scenario: Press and drag the Back or Front title bar. A click can raise the window, but dragging never moves it because the root Container defaults to affordances off despite the desktop's drag:true setting. The configured title-band drag should be operable.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopOverlap.stories.tsx
- size: line
- cause: desktop affordances disabled at the render site
- confidence: sure

## A pane's painted bottom edge can resolve to an insertion
- where: src/react/stories/DropOnEdge.stories.tsx:106 (SplitOnDrop panel chrome)
- scenario: Drag Bravo to the painted lower border of Alpha, halfway across its width. The story's panel is content-box height 100% plus two 1px borders, so the lower border extends below the pane rectangle used by the intent resolver. That pixel gives a row insertion even though the story promises a split at the middle of the bottom edge.
- evidence: read
- severity: low
- fix: src/react/stories/drop-on-edge.css
- size: line
- cause: panel border lies outside the hit-tested box
- confidence: sure

## The inspect button covers the card's printed mana and cost
- where: src/react/stories/ExoticBoard.stories.tsx:807 (CardFace)
- scenario: Look at a face-up card at its resting size on the table or in hand. CardPrint puts the mana and cost at the left of the title row, underneath the 22px Inspect button positioned 3px from the left and 4px from the top of the same frame. The button obscures the value needed to decide whether the card can be played.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-board.css
- size: line
- cause: inspect control overlaps the printed cost
- confidence: sure

## Returning an attached aura previews a tab-sized slot in the hand
- where: src/react/stories/ExoticBoard.stories.tsx:908 (YourHand)
- scenario: Drag an attached aura back over the hand. Its incoming preview item still requests the 20×26 attached tab size, so the fan leaves a tab-sized slot. On release the move listener changes it back to a 107×150 card and the row reflows again. The hand preview should use the size the aura will have after the drop, just as the unit's slot previews the tab size for the reverse move.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: only the attachment destination projects incoming aura dimensions
- confidence: sure

## A turned aura previews a rotated tab but lands as an upright tab
- where: src/react/stories/ExoticBoard.stories.tsx:84 (auraPreviewItem)
- scenario: Turn the opening aura in hand, raise enough mana, and drag it onto your unit. The preview copies the aura's 90-degree turn while assigning the 20×26 tab dimensions, so the strip reserves a 26×20 turned footprint. After the drop the resting slot draws a 20×26 upright tab regardless of the aura's turn. The preview should reserve the resting tab's footprint.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: line
- cause: card rotation carried into the attached-tab preview
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 6 findings, files read: 4 -->
