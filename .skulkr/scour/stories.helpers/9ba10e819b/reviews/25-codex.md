## Switch tab never reaches the third tab after a drop
- where: src/react/stories/Showing.stories.tsx:150 (nextTab)
- scenario: Drag card-a from the board into the middle of the visible tab in Tabs, leaving three children in the stack. Repeatedly click Switch tab. The handler alternates between the first two children in store order and never selects the third, although the story accepts the new tab and this button is the only tab selector.
- evidence: read
- severity: medium
- size: function
- cause: selects the first non-active child instead of advancing through the order
- confidence: sure

## Showing gives distinct keyboard destinations the same accessible name
- where: src/react/stories/Showing.stories.tsx:79 (makeStore)
- scenario: In the initial story, navigate with the arrow keys from tab-one to card-a. Both focusable wrappers are named “panel 1” because each is the first child of its own group. The visible pane labels and focus readout distinguish those destinations by name, and the focus targets should expose those same names to assistive technology.
- evidence: read
- severity: low
- size: line
- cause: pane labels are rendered in chrome but omitted from node meta.title
- confidence: sure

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

<!-- done: 2 findings, files read: 9 -->
