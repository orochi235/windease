## Switch tab can select the tab already on screen
- where: src/react/stories/Showing.stories.tsx:146 (nextTab)
- scenario: Focus tab-one and close it with Close focused pane. The stack displays tab-two as its fallback and keeps tab-one in its config. Drag card-a onto the stack, then press Switch tab. The handler picks tab-two again, so card-a stays behind it instead of becoming visible.
- evidence: read
- severity: medium
- size: function
- cause: compares against configured activeId instead of the effective active tab
- confidence: sure

## Strict split can measure a pane from another story instance
- where: src/react/stories/SplitOperation.stories.tsx:31 (strictFor)
- scenario: Render two SplitAndUnsplit stories on the same page. In the first, split horizontally until p1 is narrower than 120px. In the second, enable the 120px floor and split y on its untouched p1. The document-wide selector finds the first story's p1 and can refuse the split even though the second story's pane has room. The whole-row lookup also takes the first matching container when IDs repeat.
- evidence: read
- severity: low
- size: function
- cause: document-wide measurement selectors for instance-local node IDs
- confidence: sure

## Whole-row strict split checks a rounded viewport
- where: src/react/stories/SplitOperation.stories.tsx:37 (rowSizeOf)
- scenario: In a 371.75px-tall story host, enable the 120px floor and take room from the whole row. Split y twice. The first split fits, and the second needs 372px for three 120px panes and two 6px gaps. The story passes a rounded clientHeight of 372px, so the check can accept a row that is a fraction of a pixel too short.
- evidence: read
- severity: low
- size: line
- cause: integer DOM measurement for a fractional layout viewport
- confidence: likely

## Files read
src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/RestingPointer.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/Showing.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 3 findings, files read: 9 -->
