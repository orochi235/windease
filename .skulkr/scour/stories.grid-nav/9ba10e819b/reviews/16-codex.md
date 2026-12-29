## The fixed spreadsheet clips its last column behind the zone border
- where: src/react/stories/Grid.stories.tsx:649 (Spreadsheet)
- scenario: Open Spreadsheet at its default size. The fixed 640px layout spends the entire width on the six tracks and their gaps, so column E ends at layout x=640. The 640px border-box zone has a 638px inner width and clips overflow, cutting off the trailing edge of E. The whole fixed layout should fit inside the border.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed viewport includes the border
- confidence: sure

## A rejected cell request continues to describe the form after the user changes cells
- where: src/react/stories/Grid.stories.tsx:386 (PeriodicTable)
- scenario: Drag Oxygen out of its fixed cell so it flows into column 1, row 0. Try to place Hydrogen in that cell, then change Column to 2. The status still says “That cell contains a flowing element” even though the currently selected cell is empty. Editing the request should clear the refusal for the previous selection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: refusal persists across form edits
- confidence: sure

## A failed move keeps displaying Charlie's lock error after Charlie is deselected
- where: src/react/stories/MoveNodes.stories.tsx:134 (Board)
- scenario: Lock Charlie and run either board with the default selection. Clear Charlie's checkbox after the failure. Both boards now show a selection that can move, but the board that failed continues displaying a lock error for the old selection until its move button is pressed again. The error should clear when the selection that caused it changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: error state is independent of selection
- confidence: sure

## The packing story silently drops the secondary sort when the primary sort is none
- where: src/react/stories/Pack.stories.tsx:196 (PackedBoxes)
- scenario: Leave Sort at its default of none and set Then By to height. The story passes only none, so the boxes keep their input order. The packers accept a sort list and ignore the none entry, so passing both selections would apply height when there is no primary key. The control should either apply the selected key or make it unavailable in this mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: primary sort guard discards secondary key
- confidence: sure

## Panes created in the split-row demo cannot themselves be split
- where: src/react/stories/PagedGrid.stories.tsx:254 (SplitRow)
- scenario: Click Split left, then try to split the new pane as the story's “Split a pane” instruction invites. The new pane is a panel rendered by plain chrome with no split button. The split procedure supports that node, so the story should expose the same action on it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generated panels use chrome without split controls
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
<!-- done: 5 findings, files read: 9 -->
