## Fast previews ignore collapse decisions based on the order after the drop
- where: src/container-host/compute.ts:135 (compute)
- scenario: A grid has one empty child container and a collapse policy that holds it at 24 px only when its parent has one child. Preview a pane arriving from another root. The grid's fast hook receives the incumbent with its current 24 px collapse even though the destination will have two children. The full projection evaluates the policy with the arriving pane in the parent's childOrder and leaves the incumbent open.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast hook receives current collapse projection
- confidence: sure

## Fast previews skip the active-item config applied to arriving panes
- where: src/container-host/compute.ts:173 (compute)
- scenario: A strategy with a fast preview and an active-item layout, such as a stack wrapped with a forwarded custom fast hook, has show: 'dropped' and activeId set to its old tab. Preview a tab arriving from another root with an ordinary insertion request. The hook receives the old activeId and can preview the old tab or refuse the incoming tab because it has no placement. The full preview path gives the strategy the incoming tab as activeId.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: fast hook receives unprojected destination config
- confidence: sure

## The view getter exposes live state through a writable type
- where: src/container-host/host.ts:183 (view)
- scenario: A canvas binding gets host.view(), adds a pan delta to its x field, then passes the updated value to setView. Before the first view change the mutation throws because the identity object is frozen. After setting a nonidentity view, the same code silently mutates the cached snapshot and setView sees equal coordinates, so subscribers miss the pan.
- evidence: read
- severity: medium
- size: line
- cause: writable alias to the host view
- confidence: sure

## Intrinsic width stays stale after inherited typography changes
- where: src/container-host/dom.ts:208 (observeNatural)
- scenario: A content-width pane is constrained by a fixed strip pane size and contains a one-line label. An ancestor switches to a theme class that changes inherited letter-spacing, keeping the measured element's width and line height fixed. Its max-content width has changed, but neither ResizeObserver nor the subtree mutation observer fires, and the chrome observer does not watch the ancestor. The old width persists when the fixed sizing is later removed and can produce the same old measured box again.
- evidence: read
- severity: medium
- size: design
- cause: intrinsic measurement watches local mutations and box size only
- confidence: sure

## An arriving empty pane is sized from its destination before the arrival
- where: src/container-host/compute.ts:119 (compute)
- scenario: In a strip with a parent-aware collapse policy, an empty group should shrink to 24 px when the destination's projected childOrder contains it. Drag it from another zone into the strip. The host supplies an insertItem whose collapse was resolved against the live pre-drop order, so the canonical preview keeps the group open. Once the move commits, the policy sees the group in childOrder and shrinks it.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/layout-node-adapter.ts
- size: function
- cause: eager insertion item bypasses projected collapse resolution
- confidence: sure

## A rotated container reports an outside captured pointer as present
- where: src/container-host/dom.ts:260 (observePointer)
- scenario: A pointer-driven layout element rotated 45 degrees captures the pointer during a drag. Move into a corner of its screen bounding rectangle beyond the rotated border. Captured pointermove still reaches the element, and its axis-aligned bounds admit the point. The inverse transform then reports a point outside the layout box to the strategy, which should receive no pointer there.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: containment tested in the enclosing screen rectangle
- confidence: sure

## A resize batch can deliver the old element binding's size to its replacement
- where: src/container-host/dom.ts:141 (observeNatural)
- scenario: A ResizeObserver batch contains measurements for two panes. On the first pane's notification, a synchronous subscriber reuses the second pane's element for a different child and updates its content. The next entry looks up the element's new owner and publishes the old contentRect under the new child's ID. A later observation can correct it, but the new binding publishes the old dimensions in the meantime.
- evidence: read
- severity: low
- size: function
- cause: observer ownership looked up after earlier entries notify subscribers
- confidence: sure

## A refused preview can hold stale drag-dependent collapse geometry
- where: src/container-host/inputs.ts:121 (collapseKey)
- scenario: A grid with maxItems: 1 has one empty child container. Its policy collapses that child only when it is the sole child, and opens it wider when drag.accepts(child) becomes true. A headless host sets an incoming preview, which the grid's capacity check refuses, so the fast hook draws the existing one-child layout. A subsequent setDrag changes whether the child would accept the drag. The key still examines the hypothetical two-child layout, where the policy gives no extent either time. The refused preview stays cached at the previous width even though the visible layout's policy answer changed.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: invalidation tracks hypothetical items when the preview draws incumbent items
- confidence: sure

## A touch ending inside the box clears a mouse pointer that is still there
- where: src/container-host/dom.ts:300 (observePointer)
- scenario: On a touchscreen laptop, hover a mouse over a pointer-driven layout, then tap the box without moving the mouse. The touch pointerenter replaces the recorded mouse coordinates. The touch's pointerleave after pointerup clears the single sample and stops tracking, so the layout loses its hover until the user moves the mouse again.
- evidence: read
- severity: low
- size: function
- cause: all pointer IDs share a single sample and leave handler
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 9 findings, files read: 5 -->
