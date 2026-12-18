## The incoming pane loses the drag-aware collapse answer during float placement
- where: src/tear.ts:413 (evaluateFloatPlacement)
- scenario: A headless DragEngine tears an empty container tab, and a custom destination float hook reads incoming.collapse to position the pane. The collapse policy returns an extent only during the active drag. tearInputAt supplies that drag and resident projections see it, but the incoming projection uses only the host context. The hook gets no collapse extent for the incoming pane and sets a different position from the one its drag input calls for.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: line
- cause: incoming item projection omits the explicit drag override
- confidence: sure

## A mounted nonfloating strategy can inherit an obsolete float hook
- where: src/tear.ts:154 (floatContext)
- scenario: Float a pane while a container host resolves its strategy ID to desktop. Remount the host with a registry that resolves the same ID to a strip, keeping the store and container. Stack the pane with a sibling. floatContext skips the live strip and returns the cached desktop hook because the store's strategy ID and installation never changed. The wrap treats the strip pane as floating and can remove its retained x/y placement and restore an old preferred size on it.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: saved strategy fallback ignores live registry resolution
- confidence: sure

## Floating into an ancestor can dissolve the requested destination
- where: src/tear.ts:335 (floatNode), src/tear.ts:757 (dockNode)
- scenario: A non-root floating container with autoUnsplit holds a single autoPrune stack with a single tab. Float that tab into the floating container. The move first inserts it and writes the float position. Settlement prunes the empty stack, then unsplits the floating container because the arrival is its sole remaining child. The call succeeds with the tab in the grandparent and the requested floating container and its position gone. An explicit dock into an autoUnsplit stack can lose its destination through the same sequence when the old child was the autoPrune source container. These operations need to preserve the requested destination or refuse the move atomically.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/move/settle.ts, src/store/options.ts
- size: design
- cause: arrival metadata is applied before coalescence that can remove the destination
- confidence: sure

## Headless drag measurements do not reach the float hook for the incoming pane
- where: src/tear.ts:414 (evaluateFloatPlacement)
- scenario: A headless DragEngine provides naturalSizeOf for a content-sized tab and uses a custom float strategy that reads incoming.natural to constrain where the pane can land. The drag engine can measure the tab for tear sizing, but the incoming LayoutItem takes its natural size only from registered ContainerHosts. The float hook receives no natural size and uses its fallback even though the caller supplied the measurement.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: source measurement lookup bypasses the drag engine's measurement provider
- confidence: sure

## Files read

src/tear.ts

<!-- done: 4 findings, files read: 1 -->
