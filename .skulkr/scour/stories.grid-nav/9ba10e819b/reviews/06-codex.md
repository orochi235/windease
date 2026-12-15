## The navigation comparison takes keyboard focus on mount
- where: src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)
- scenario: Open the story by keyboard. Both stores already have Alpha focused when their FocusProviders mount, so each provider calls the DOM focus adapter. The custom board mounts second and its Alpha takes the caret. The next Tab advances beyond the boards instead of letting the user enter the comparison at the built-in board as instructed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: both boards seed focus before their DOM adapters mount
- confidence: sure

## The lock walkthrough can skip the locked pane after resetting the boards
- where: src/react/stories/MoveNodes.stories.tsx:261 (OneBatchVersusALoop)
- scenario: Uncheck Charlie while experimenting with the selection, then follow the instruction to lock Charlie and press both Move buttons again. Locking recreates the stores but retains the shared selection, so both moves succeed and the promised partial move versus atomic refusal never occurs. The walkthrough needs to restore or explicitly require the selection it describes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the walkthrough assumes a selection the reset does not restore
- confidence: sure

## Blank periodic-table coordinates are submitted as zero
- where: src/react/stories/Grid.stories.tsx:384 (PeriodicTable)
- scenario: Clear Column while leaving Row at 0 and press Place for the default element Neon. The change handler converts the empty input to 0 and the controlled field replaces the blank with that value. Neon is sent to Hydrogen's cell and becomes unplaced. The form should let the user leave the field blank while editing and reject submission until both coordinates are supplied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eager numeric conversion of empty input
- confidence: sure

## The periodic-table form can displace an element that already occupies the destination
- where: src/react/stories/Grid.stories.tsx:349 (PeriodicTable)
- scenario: With Drop onto a cell unchecked, drag Oxygen so that it flows into column 1, row 0. Then use Place to send Neon to column 1, row 0. The form only checks stored explicit cells, so Neon reserves Oxygen's displayed cell and Oxygen flows elsewhere. The story says the existing occupant keeps its cell and the newcomer goes to Unplaced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the collision check sees explicit placements only
- confidence: sure

## Increasing the minimum row height from its lowest setting lowers the effective minimum
- where: src/react/stories/Justified.stories.tsx:129 (Photos)
- scenario: With the target at 160, the Min row height slider starts at 0 while the layout applies the default minimum of 80. Press Right once on the slider and it changes the layout's minimum to 10. The control should move through effective minimums in order or expose the default separately from the numeric minimum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero doubles as a sentinel for a larger default
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 5 findings, files read: 5 -->
