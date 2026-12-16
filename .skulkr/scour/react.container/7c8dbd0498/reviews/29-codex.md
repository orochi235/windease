## Equal-depth placed panes ignore a raise
- where: src/react/Container.tsx:643 (StoreContainer)
- scenario: Use a custom strategy that overlaps two panes at z = 0 and set raise to 'click'. Click an exposed part of the lower pane. The store moves it to the end of childOrder, but the wrappers keep their original DOM order and CSS has no updated depth to break the tie. The clicked pane stays underneath its sibling.
- evidence: read
- severity: medium
- size: function
- cause: stable DOM order without a paint-order tie-breaker
- confidence: sure

## Reordering a memoized pane list leaves its store order stale
- where: src/react/ParentContext.tsx:55 (useChildRegistry)
- scenario: Under a default-sorted Zone, a nested list owns the order of two keyed memoized pane components. Change the nested list's local state from A, B to B, A while keeping the pane props and contexts unchanged. React can move both DOM subtrees without rendering either pane or the Zone. No observations or reports reach the registry, so childOrder remains A, B and a strategy lays them out in the old order.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: inferring sibling positions from renders that memoization can skip
- confidence: sure

## An armed keyboard seam can close a replacement pane
- where: src/react/AffordanceHandle.tsx:310 (AffordanceHandle)
- scenario: Use arrow keys to arm a strip seam configured to destroy its right pane at the floor. Before Enter, replace that pane in the same store with a new visible node using the same ID and size at the same slot in one synchronous update. The seam keeps its key, endpoint and candidate ID. The keyboard guard and live bury check accept those values, so Enter destroys the new pane. The old arm should expire when the participant's lifecycle instance changes.
- evidence: read
- severity: medium
- size: function
- cause: keyboard gestures omit the participant identity check used for pointer presses
- confidence: sure

## NodeRenderer preserves the previous document's editor state across a store swap
- where: src/react/NodeRenderer.tsx:87 (NodeRenderer)
- scenario: Compose the exported raw Context provider with NodeRenderer and switch from one store to another. Each has a visible editor with the same ID and kind, and chrome returns an uncontrolled input initialized from the node's title. The node prop switches documents but the input retains the old document's value because ChromeSlot's key is unchanged. The Root entry point resets the same editor on a store switch.
- evidence: read
- severity: medium
- size: line
- cause: store identity only participates in Root's key
- confidence: sure

## A dormant strategy overrides the CSS drop axis in a flow Container
- where: src/react/Container.tsx:493 (StoreContainer)
- scenario: Render a node with hints.render set to 'flow', a dormant strip strategy configured with axis 'y', and a horizontal flex style on Container. The drop target receives 'y' as its declared axis and uses vertical seams for a horizontal row. With panes of equal height, moving left and right across the row does not cross those seams. The equivalent flow Zone ignores the dormant strip axis and infers 'x' from CSS.
- evidence: read
- severity: medium
- size: line
- cause: forwarding strategy axis in flow mode
- confidence: sure

## Two independent pane commits can reorder a Zone without a JSX move
- where: src/react/ParentContext.tsx:58 (useChildRegistry)
- scenario: A default-sorted Zone has A then B, each beneath a separate stateful wrapper. In the same event, use one flushSync to change B's className and a second to change A's className. Neither commit moves either pane in JSX. Both reports land in the same pendingReports set in B, A order before its microtask runs. The registry permutes the committed slots to B, A and triggers reconciliation, changing childOrder on a styling update.
- evidence: read
- severity: medium
- size: design
- cause: treating multiple commits in one microtask as a single DOM traversal
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
