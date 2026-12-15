## Fast grid preview keeps the group that the drop will remove
- where: src/container-host/compute.ts:90 (compute)
- scenario: Drag the last tab from an auto-pruning stack into its enclosing grid → the fast preview lays out both the stack and the incoming tab, using two cells or rejecting capacity. The drop removes the stack, and the ordinary preview projection already removes it.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: fast preview bypasses structural departure projection
- confidence: sure

## Placement writes can throw halfway through a seam resize
- where: src/container-host/placement.ts:137 (applyPlacements)
- scenario: Resize two uncontrolled panes while a synchronous placement listener unregisters the second pane in response to the first pane's size change → the second patch throws after the first has committed. If the listener moves the second pane into another container instead, the same loop writes the old parent's size into its new membership.
- evidence: read
- severity: medium
- size: design
- cause: per-pane events expose a partially committed batch
- confidence: sure

## Affordance dispatch mixes the live strategy with published geometry
- where: src/container-host/strategy-calls.ts:60 (dispatchAffordance)
- scenario: With store throttling enabled, switch a strip from horizontal to vertical and dispatch a seam gesture before publication → the host selects the live vertical config for the reducer but finds the affordance using the published horizontal config in runStrategyForContainer. The legality check and gesture context can describe a different seam from the one being changed.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/layout-node-adapter.ts
- size: design
- cause: dispatch uses two store projections
- confidence: sure

## A throttled render-mode change can leave a host stuck in its old mode
- where: src/container-host/wire.ts:56 (wire)
- scenario: Read a throttled host's placed layout, set its parent node's hints.render to flow, then read again before publication (including from a synchronous host subscriber) → the early read caches placed mode again. When the hint publishes, the parent has the same container reference and its publish event is ignored, so the host can keep returning placed mode indefinitely.
- evidence: read
- severity: medium
- size: line
- cause: publication fallback ignores parent hints
- confidence: sure

## Scrolling a wrapper leaves pointer-driven layout at the old content point
- where: src/container-host/dom.ts:160 (observePointer)
- scenario: Use Container with pointer enabled and an external scrollRef, move the mouse over its contents, then wheel-scroll the wrapper while holding the mouse still → the layout element moves under the pointer, but the wrapper's scroll event never reaches the listener on the layout element. A pointer-driven pass such as swell keeps using the pre-scroll point until another pointermove.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: pointer observation listens only to the layout element's scroll
- confidence: sure

## Reattaching a headless host can resume a stale drag and pointer
- where: src/container-host/host.ts:285 (destroy)
- scenario: A canvas binding supplies setDrag and setPointer, destroys its host while the cursor is over an empty child, then reattaches the host for a new mount → layout still sees the old pointer, and the old drag's accepts callback can keep the child expanded until the new binding supplies input. The destroyed host also retains that callback and any objects it closed over.
- evidence: read
- severity: low
- size: line
- cause: teardown resets DOM-driven input only
- confidence: sure

## The next-page command can miss a page that already exists in the store
- where: src/container-host/strategy-calls.ts:117 (command)
- scenario: In an assigned-page container with throttling and no fixed page count, write a child onto page 1 and immediately call host.command({ type: 'next' }) from page 0 → the command counts pages from published children, sees only page 0, and does nothing. Once publication catches up, the child is on page 1 and the host is still on page 0.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: a state-changing command uses published children
- confidence: sure

## Cell picking can test occupancy on a different page from the one on screen
- where: src/container-host/strategy-calls.ts:36 (cellAt)
- scenario: Show page 0 of a throttled page-wrapped grid with cell (0,0) occupied, then switch to page 1 where that cell is empty. Before publication, ask the host for the cell at (0,0) → cellAt uses page 1 from live state and accepts the cell even though the published layout still displays page 0 with the cell occupied.
- evidence: read
- severity: medium
- size: function
- cause: cell picking combines published layout inputs with live state
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 8 findings, files read: 10 -->
