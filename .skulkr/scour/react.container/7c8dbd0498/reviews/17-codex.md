## A memoized preset can change sibling slots without changing JSX order
- where: src/react/ParentContext.tsx:63 (useChildRegistry)
- scenario: Render a memoized panel A before panel B in a Zone that uses default JSX ordering. On a parent render that changes only B's props, the shell resets observations and B reports its render position while A bails out. The snapshot puts B first and appends A, so the Zone changes store order to B, A even though JSX still declares A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations replace committed sibling order
- confidence: sure

## A shown-again pane moves to the last flow slot under raise configuration
- where: src/react/Container.tsx:580 (StoreContainer)
- scenario: Render flow panes A then B with `raise: 'focus'`. Hide A and show it again without focusing or reordering anything. The Store still has A, B, but hiding prunes A from the slot cache and showing appends it after B, moving both CSS flow slots.
- evidence: read
- severity: medium
- size: function
- cause: flow slots retained only while children are visible
- confidence: sure

## An indexed move into a flow container is drawn at the end when raises are enabled
- where: src/react/Container.tsx:583 (StoreContainer)
- scenario: Render flow panes A and B with `raise: 'click'`, then drag C from another container to the seam before A. The cross-parent move commits C, A, B and emits `node.moved`. The slot cache only rebuilds on `node.reordered`, so the displayed DOM order becomes A, B, C.
- evidence: read
- severity: medium
- size: function
- cause: new members always appended to cached flow slots
- confidence: sure

## Hiding a root Container leaves its geometry registered
- where: src/react/Container.tsx:426 (StoreContainer)
- scenario: Mount a root Container under GeometryProvider and call `store.hideNode(rootId)` while keeping its JSX mounted. The frame switches to display:none and its layout stops, yet the geometry publisher remains enabled and writes the hidden root's zero-sized DOM box into the registry. The entry should be removed until the root is displayed again.
- evidence: read
- severity: low
- size: line
- cause: geometry publication bypasses the active-container guard
- confidence: sure

## Replacing the chrome handler for an unchanged kind can crash React
- where: src/react/NodeRenderer.tsx:85 (NodeRenderer)
- scenario: A visible editor uses a kind-map handler that calls one useState hook. Switch the same kind's handler to a different function that calls two hooks, keeping the node and store. ChromeSlot calls the new handler on the old React fiber because the slot key only includes the ID and kind, so React throws a hook-count error. Different handlers need independent hook state when the caller replaces them.
- evidence: read
- severity: medium
- size: design
- cause: handler replacement reuses the previous handler's hook slot
- confidence: sure

## A resize lock added during an armed drag does not prevent the seam from destroying a pane
- where: src/react/AffordanceHandle.tsx:115 (AffordanceHandle)
- scenario: Arm a strip gutter configured with `overshoot: 'destroy'`. In a pointerup capture handler, set `lock.resize` on either affected pane, then let that same event reach the gutter before React removes it. The live affordance dispatch would refuse the locked seam, but release still unregisters the armed victim because permitsBury checks arrange and destroy locks only.
- evidence: read
- severity: medium
- size: function
- cause: release guard omits affected panes' resize locks
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
