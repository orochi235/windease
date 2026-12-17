## Repel describes a negative gap that the layout replaces with its default

- where: src/react/stories/Repel.stories.tsx:160 (RepelZone)
- scenario: Enter -1 in the numeric gap control and add two windows at Center. The hint says the windows keep -1px from each other, but repelStrategy rejects negative gaps and places them at its default gap. The control should constrain the input or the hint should report the gap actually used.
- evidence: read
- severity: low
- fix: src/react/stories/Repel.stories.tsx
- size: line
- cause: raw control value displayed after strategy fallback
- confidence: sure

## Unsplit loses the surviving column groups from a two-axis split

- where: src/react/stories/SplitOperation.stories.tsx:69 (SplitAndUnsplit, attempt)
- scenario: Click split both on the initial pane, then click unsplit twice. The first unsplit dissolves g1 and promotes g1-c0 and g1-c1 into the root, leaving both vertical splits visible. The second click does nothing because the story recorded only g1. The story should let the user dissolve the remaining column groups with the same control.
- evidence: read
- severity: low
- fix: src/react/stories/SplitOperation.stories.tsx
- size: function
- cause: only the outer group is tracked for a multi-group split
- confidence: sure

## Vertical overflow stories acquire a horizontal scrollbar with wider native scrollbars

- where: src/react/stories/Scrolling.stories.tsx:181 (ScrollAwareNavigation), :240 (DragToTheEdgeToScroll), :300 (PresetDragToTheEdgeToScroll), :403 (GridOverflowModes)
- scenario: Open the dock demos or switch the grid to scroll mode in a browser with a 17px classic vertical scrollbar. The 300px dock scroller has 283px left for its fixed 284px container, and the 460px grid scroller has 443px left for its 444px container. Each gains horizontal overflow even though the fixture is demonstrating vertical overflow, and the horizontal scrollbar takes height from the usable viewport.
- evidence: read
- severity: low
- fix: src/react/stories/Scrolling.stories.tsx, src/react/stories/capabilities.css
- size: function
- cause: fixed layout widths assume at most 16px of scrollbar space
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 3 findings, files read: 7 -->
