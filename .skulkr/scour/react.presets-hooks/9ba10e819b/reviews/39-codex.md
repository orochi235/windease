## Hiding a renderer can leave its unplaced entries in the geometry registry after unmount
- where: src/react/focus/usePublishGeometry.ts:310 (usePublishGeometry)
- scenario: A visible root uses a stack and publishes its inactive tab as unplaced. Apply CSS display:none and refresh geometry while the root node remains registered. The root gives up its rect and clears unplacedWritten, but leaves the registry's unplaced entry. Unmount that view without unregistering the store tree (for example, an imperative Container view). The cleanup has lost the reference needed to remove the entry, so useGeometrySource still reports the inactive tab as unplaced even though no view supplies that result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership loss forgets the unplaced write before retracting it
- confidence: sure

## A CSS-hidden member still publishes rectangles for its children
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Render a member's placed Container separately from its store root, as in the separate-member geometry test, and put its view inside a responsive display:none wrapper. On a geometry refresh, the member shell has a zero DOM rect and no inherited geometry owner. The child projection still writes positive-size strategy rectangles, typically around document origin, so useGeometrySource reports panes with no rendered boxes as placed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the rendered-box check only gates root publication
- confidence: sure

## Width-only measurement changes vertical spacing in flow containers
- where: src/react/measure.tsx:69 (MeasuredContent)
- scenario: A nested flow Zone has a 300px height from its parent and lays out two short children with display:flex, flex-direction:column and justify-content:space-between. Adding hints.sizing.w = 'content' puts both children inside a single max-content-height flex item with flex:0 1 auto. The outer zone still has its full height, but the inner flex column has no extra space to distribute, so the second child moves from the bottom to immediately after the first.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: function
- cause: the inherited layout wrapper uses intrinsic height for width-only measurement
- confidence: sure

## Scroll inside a descendant closed shadow root is omitted from placed geometry
- where: src/react/focus/usePublishGeometry.ts:87 (scrolledSlots)
- scenario: Use the same React portal arrangement as the descendant shadow-scroller geometry test, but keep the ShadowRoot reference returned by attachShadow({ mode: 'closed' }) and portal the placed slot into that root's scroller. The traversal cannot enter the closed root through host.shadowRoot, so it neither measures the slot's intervening scroll offset nor installs a listener inside the boundary. The pane moves in the browser while its published rect stays at the unscrolled position, even on an explicit geometry refresh.
- evidence: read
- severity: low
- fix:
- size: design
- cause: private slot discovery depends on walking open shadow roots
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 5 -->
