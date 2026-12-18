## Stacking a headless desktop window leaves its desktop coordinates on the tab
- where: src/tear.ts:157 (floatContext)
- scenario: Create a desktop window with placement `x: 300, y: 200` directly through the store, then call `stackNodes` onto it before mounting any host or calling `floatNode`. The wrapper inherits the desktop coordinates and the original window keeps them inside the stack. Wrapping the same nodes with a mounted desktop host clears the coordinates from the original window. The built-in desktop is resolvable headlessly and the wrap should clear its float keys on both paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: float strategy lookup requires a host or a prior float
- confidence: sure

## A sized tear discards the placement size returned by a custom float hook
- where: src/tear.ts:480 (evaluateFloatPlacement)
- scenario: Use the supported custom float hook shape with `keys: ['size']` and have `place` return `size: { w: 100, h: 80 }` for its destination slot. Float a tab with a supplied body size of 240 × 160. The merge overwrites the hook's size with `undefined`, so the destination receives no placement size even though the hook explicitly chose one. The same hook output is applied when the tear has no body size.
- evidence: read
- severity: medium
- fix: src/layout/float-size-record.ts
- size: design
- cause: cleanup clears hook output along with carried placement
- confidence: sure

## A size-less transfer erases a newer fixed size that docking would preserve
- where: src/tear.ts:471 (evaluateFloatPlacement)
- scenario: Float a pane with an explicit tear size through a custom strategy whose float keys include `size`. Resize it afterward with `patchPlacement(id, { size: { w: 180 } })`. Transfer it to desktop with `floatNode`, supplying the custom strategy as `from` and leaving out `input.size`. The transfer deletes the 180 px width as an old float key, even though `dockPlacementFor` recognizes the same width as a later edit and preserves it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transfer cleanup ignores the size record's ownership test
- confidence: sure

## Headless drag measurements reach the tear body but miss the float hook's incoming pane
- where: src/tear.ts:414 (evaluateFloatPlacement)
- scenario: Use `DragEngine` with its `naturalSizeOf(parentId, childId)` callback and a content-sized tab, as in `src/dnd/DragEngine.tear.test.ts`. A custom destination float hook that aligns the incoming pane using `incoming.natural` sees no measurement without a mounted source `ContainerHost`, even though the tear-size reader already has the tab's measurement from the engine callback. The incoming layout item should include that measurement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: incoming measurement lookup reads only registered hosts
- confidence: sure

## An incoming empty pane loses the active drag in its collapse query
- where: src/tear.ts:413 (evaluateFloatPlacement)
- scenario: In a headless drag, tear an empty container tab with a collapse policy returning 100 px when `drag.ids` contains that tab and 20 px otherwise. A custom float hook using `incoming.collapse.extent` gets 20 px even though the engine supplied the drag and the resident layout items receive it. Both projections should pass the drag through to the policy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: supplied drag is forwarded only for residents
- confidence: sure

## Auto-unsplitting a floated stack can erase the original tab's saved fixed width
- where: src/tear.ts:628 (prepareFloatSlot)
- scenario: Give tab A a fixed placement width of 120 px, tear it into a floating parent at 300 × 200, then stack B onto A. The wrapper takes A's floating slot and A regains the 120 px width inside it. Move B out so the wrapper auto-unsplits back to A. Promotion replaces A's placement with the wrapper's, whose size record omitted the saved width. Dock A again and the 120 px width is gone. The promoted pane needs a size record that can restore its own width after it leaves the floating slot.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/drop-departure.ts
- size: function
- cause: survivor record captures its preferred hint but omits its fixed placement size
- confidence: sure

## Replacing a mounted float strategy can leave wraps using the old strategy
- where: src/tear.ts:154 (floatContext)
- scenario: Float a pane while a registry maps `main` to a desktop strategy, then change the provider's `main` entry to strip without changing the node's strategy ID. The new host draws the pane as a tile. When stacking or splitting it, `floatContext` skips the new host and uses the remembered desktop hook, clearing desktop placement and float size metadata from the tiled pane. The current registry should determine whether the pane has a floating slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached strategy identity omits the mounted registry
- confidence: sure

## Files read

src/tear.ts

<!-- done: 7 findings, files read: 1 -->
