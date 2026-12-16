## Gesture accepts asynchronous commits that it rejects after invoking them
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: A host supplies an async commit that awaits persistence before writing the released pane's position. The callback type accepts it, but release throws and reports cancellation after invoking it. The write can still run after the await, outside the undo bracket. The callback type should reject this usage before the gesture runs.
- evidence: read
- severity: medium
- size: design
- cause: a void return type admits Promise-returning callbacks
- confidence: sure

## A stack registered under an alias skips implicit tab fallback during a drop preview
- where: src/layout-node-adapter.ts:524 (runStrategyWithOptions)
- scenario: Register stackStrategy under "tabs" with fallback "next" and no activeId. Its first tab is an auto-pruning group, followed by a tab pinned at index 1 and an unpinned tab. Drag the group's last child out to seam 1 of the same stack. The commit selects the pinned tab, the next tab before the group disappeared. The preview skips fallback for "tabs" and shows the arriving child, which becomes first after the pin is preserved and the group is removed.
- evidence: read
- severity: medium
- size: function
- cause: preview identifies stacks by their registration key
- confidence: sure

## A stale activeId masks the actual departing tab during preview
- where: src/layout-node-adapter.ts:540 (runStrategyWithOptions)
- scenario: In a stack with fallback "next", activeId names a previously removed tab, so the visible first tab is an auto-pruning group. The next tab is pinned at index 1. Drag the group's last child out to seam 1. The preview treats the missing ID as active, skips fallback, and displays the arriving child at the first slot after the prune. The commit recognizes the group as the active tab and selects the pinned tab.
- evidence: read
- severity: medium
- size: function
- cause: preview trusts a configured ID without resolving the effective active tab
- confidence: sure

## The standalone layout adapter can reintroduce a child rejected by its filter
- where: src/layout-node-adapter.ts:455 (runStrategyWithOptions)
- scenario: A filtered layout renders only panels of kind "editor". Preview inserting a visible "tool" panel from another container. Ordinary child projection excludes tool panels, and ContainerHost also rejects an incoming source rejected by includeChild. The standalone runStrategyForContainer path checks includeChild only for same-parent sources and splices the incoming tool into the layout anyway.
- evidence: read
- severity: medium
- size: line
- cause: preview source filtering is conditional on current parent
- confidence: sure

## A filtered stack preview chooses a different fallback tab from the commit
- where: src/layout-node-adapter.ts:526 (runStrategyWithOptions)
- scenario: A stack has visible tabs A, Group, B, and C in that order, with Group active and fallback "next". One rendering host filters out B. Preview moving Group's last child to the end of the stack, pruning Group. The preview chooses C because B is absent from the host's projected items. The store chooses B because B is still visible in the tree, and the filtered host then renders A as its first available tab.
- evidence: read
- severity: medium
- size: function
- cause: store-level fallback is computed from renderer-filtered items
- confidence: sure

## A split preview drops slot channels from the dragged half
- where: src/layout-node-adapter.ts:688 (runStrategyWithOptions)
- scenario: A parent strategy gives the target slot an opacity channel, such as a receding row whose cards read opacity by ID with useChannelsForSelf. Preview splitting a card into that dimmed slot. The adapter paints two halves in the slot and projects sticky insets to both, but returns the original channel map, keyed only by the target. The dragged half renders at default opacity even though the split preview places it in the same dimmed slot.
- evidence: read
- severity: low
- size: function
- cause: split result remaps geometry without projecting slot channels
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 6 findings, files read: 13 -->
