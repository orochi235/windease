## A measured tab can disappear when floated without an explicit size
- where: src/tear.ts:331 (floatNode)
- scenario: Give a stack tab content sizing with a 210 × 150 measurement on its source ContainerHost and no fixed or preferred size. Call the documented imperative floatNode with only at into a desktop with its own ContainerHost. The source measurement is supplied to the float hook, but desktop only writes position and floatNode persists a preferred size only when input.size exists. The destination has no measurement for the tab, so desktop reports it unplaced. The documented measured-size case should produce a visible window.
- evidence: read
- severity: medium
- size: function
- cause: source measurement is used for hook input but lost on transfer
- confidence: sure

## Stacking a headless desktop window leaves its desktop coordinates on the tab
- where: src/tear.ts:156 (floatContext)
- scenario: Register a desktop window with explicit x and y, render the desktop with runStrategyForContainer, then use stackNodes to stack a tab onto that window. Without a ContainerHost or prior floatNode call, floatContext does not see the strategy recorded by the headless runner. The replacement stack inherits the position, but the original window also keeps x and y as a tab. With a mounted desktop, the same operation clears them from the tab.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: float context ignores the headless renderer's strategy
- confidence: sure

## Splitting a cascaded desktop window shifts the next window onto its position
- where: src/tear.ts:582 (placeFloatSlot)
- scenario: With a mounted desktop at cascade 30, show two sized windows with no explicit coordinates. They appear at (0, 0) and (30, 30). Split the first window in place. The wrapper receives explicit (0, 0) and stops consuming a cascade slot. The second window now also starts at (0, 0), covering part or all of the new wrapper. Replacing the first window should preserve the cascade slot it held.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/place.ts
- size: design
- cause: persisting the replacement's position removes its implicit cascade slot
- confidence: sure

## Float placement sees a resident as open even when the tear will empty it
- where: src/tear.ts:383 (projectFloatDestination)
- scenario: Put an auto-pruning stack containing one tab inside a group that stays mounted when empty. The group is a child of a floating destination. Enable collapse and use a custom float hook that positions the new window beyond the retained group's reported extent. Tear the last tab up to the destination. The hook sees the group as open because the empty stack is still linked when the hook runs. Settlement then prunes the stack and the actual layout collapses the group, leaving the float at a position based on the old extent.
- evidence: read
- severity: low
- size: function
- cause: resident list is projected but collapse reads the pre-settlement tree
- confidence: sure

## A floating wrapper loses the fixed size its slot should restore on docking
- where: src/tear.ts:536 (replacementFloatRecord)
- scenario: Float a tab that has placement.size of { w: 180 } using a tear size of 300 × 200. Stack another pane onto the floating tab and then dock the resulting wrapper. The original float record saved the 180px width and the new wrapper keeps the floating extent, but its replacement record only retains preferred-size metadata. Docking the wrapper loses the slot's fixed width, which docking the unwrapped tab would have restored.
- evidence: read
- severity: low
- size: function
- cause: replacement size record drops priorPlacementSize
- confidence: sure

## Files read

src/tear.ts

<!-- done: 5 findings, files read: 1 -->
