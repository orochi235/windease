## Switch tab can leave the visible tab unchanged after the active tab leaves
- where: src/react/stories/Showing.stories.tsx:150 (StackPagesAndDock.nextTab)
- scenario: Drag card-a from the board into the tabs group, then close tab-one while it is active and focused. The stack shows the first remaining child because activeId still names tab-one. The next Switch tab click selects that same visible child instead of switching to the other remaining tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw activeId used in place of the effective stack selection
- confidence: sure

## Switch tab cannot reach every tab after a drop adds a third one
- where: src/react/stories/Showing.stories.tsx:150 (StackPagesAndDock.nextTab)
- scenario: Drop card-a into the tabs group while tab-one and tab-two are present. The group accepts it as a third tab. Repeated Switch tab clicks alternate between the first two children in the resulting order, so the third child cannot be reached through the story's tab control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selecting the first different child instead of advancing through tab order
- confidence: sure

## Keyboard navigation announces different panes with the same name
- where: src/react/stories/Showing.stories.tsx:78 (makeStore)
- scenario: Focus tab-one and press Right to focus card-a. Both are the first panel in their respective groups, so both get the accessible name “panel 1” even though the story displays different names. A screen-reader user navigating the example cannot distinguish the panes by the announced names.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visible pane names omitted from metadata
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

<!-- done: 3 findings, files read: 9 -->
