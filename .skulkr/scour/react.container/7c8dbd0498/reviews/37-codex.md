## Releasing a seam before its last move paints can animate the resize
- where: src/react/AffordanceHandle.tsx:458 (AffordanceHandle.release)
- scenario: Drag a strip seam with the default settle duration and release at the same coordinates as the last pointermove, before the browser samples the new sizes. The move wrote the sizes with transitions suppressed, but the release's zero-delta sample returns undefined and drops suppression immediately. The browser can then sample the new sizes with transitions enabled and animate the final drag step. The same loss of suppression occurs when a throttled store is still holding the last move's publication at release.
- evidence: read
- severity: medium
- fix: src/react/useSettle.ts
- size: function
- cause: final paint hold depends only on writes in the pointerup sample
- confidence: sure

## A replacement pane inherits the removed pane's measurement width
- where: src/react/Container.tsx:850 (StoreContainer)
- scenario: Replace a placed height-by-content pane with a new pane using the same ID in a single store transaction. If the replacement initially goes unplaced and the strategy supplies no probe width, its hidden probe wraps at the removed pane's cached width. The layout effect then copies that stale width forward every time the new pane stays unplaced. The replacement should start with its own measurement or the viewport fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measurement width cache keyed by parent and child IDs without registration identity
- confidence: sure

## Keyed siblings portaled outside a Zone keep stale declaration order
- where: src/react/ParentContext.tsx:224 (useChildRegistry.snapshot)
- scenario: Portal two keyed Panels from a Zone into a separate DOM host, then reverse them in the portal's JSX. The existing shell elements and order props are unchanged, while the panels still register with the Zone through React context. The bound registry discards the render observations and sorts only shells contained by the Zone's DOM host, so the portal's new order never reaches childOrder. The default sort should reflect the updated declaration order for these siblings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bound snapshot ignores render order for out-of-host children
- confidence: sure

## A mounted StoreContainer exposes children before its parent is shown
- where: src/react/Container.tsx:461 (StoreContainer)
- scenario: Register a container, register and show two children, and mount a direct Container with chrome and a viewport while the parent remains in its initial mounted state. StoreContainer renders the children and enables the parent's drop target before showNode is called for the parent. Rendering the same tree through NodeRenderer waits for the parent's visibility transition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: render and interaction gate omits the mounted lifecycle state
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
