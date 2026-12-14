## Chrome maps dispatch inherited object members as handlers
- where: src/react/NodeRenderer.tsx:40 (resolveChrome)
- scenario: Give a node the consumer-defined kind `constructor` and render it with a plain chrome map that defines only `default`. The renderer calls the inherited Object constructor and passes its object result to React, which throws instead of drawing the default chrome. The kind `toString` similarly renders an inherited method's return value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: prototype lookup treated as a registered handler
- confidence: sure

## The declarative container branch drops layout, parent context, and interactive props
- where: src/react/Container.tsx:269 (DeclarativeContainer)
- scenario: Use the documented children form to put a `<Panel id="pane" />` in a `<Container parentId={dockId} viewport={...} affordances>`. The wrapper publishes neither `dockId` as the parent nor placements, and never mounts the affordances. Even a panel with an explicit parentId receives no placement from this container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: children shortcut bypasses the container bindings
- confidence: sure

## A long-lived container retains every child and preview ID it encounters
- where: src/react/Container.tsx:504 (StoreContainer)
- scenario: Open and close panels with fresh IDs in a long-lived dock, or drag fresh panels across it without dropping. Its first-seen map grows on every new ID and never removes departures, even when click/focus raising is disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-seen ordering cache has no eviction
- confidence: sure

## Preview remounts the drag handle inside a content-sized child
- where: src/react/Container.tsx:552 (StoreContainer)
- scenario: Drag a panel with `hints.sizing` using a `DragHandle` in its chrome, then enter an accepted same-parent layout preview. The normal path wraps the chrome in MeasuredContent, but the preview path renders NodeRenderer directly. React remounts that subtree, dropping its DOM and pointer capture during the gesture the preview is supposed to preserve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview changes the chrome subtree's component type
- confidence: sure

## Unrelated pointers can resize a seam or commit its armed bury
- where: src/react/AffordanceHandle.tsx:151 (AffordanceHandle)
- scenario: Hold and drag a gutter with one finger. Put another finger down on the same gutter or lift that finger while it is over the gutter. The second press replaces the first gesture's origin and capture state, and subsequent movement or release from either pointer drives or finishes the shared gesture. A secondary mouse button can also initiate a resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no initiating pointer identity or button check
- confidence: sure

## Toggling fit leaves drop hit-testing bound to the detached container
- where: src/react/Container.tsx:391 (StoreContainer)
- scenario: Add `fit="contain"` to an already-mounted container with a fixed viewport under DragProvider, or remove it. Inserting or removing the frame replaces the inner div while StoreContainer itself remains mounted. The drop-target effect captures the old div and has no dependency that changes with this toggle, so the newly drawn container no longer receives drops at its visible position.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: drop-target registration follows ref identity instead of element identity
- confidence: sure

## Dragging a frozen grid track applies its scroll offset as a resize
- where: src/react/AffordanceHandle.tsx:169 (AffordanceHandle)
- scenario: Give a grid a frozen first column and resizable pixel tracks, scroll right by 80 layout pixels, then drag the first column seam right by 1 pixel from its center. The handle reconstructs point.x from the visually shifted affordance rect, but grid compares it to the unscrolled seam center. It requests 81 pixels of growth before clamping.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: dispatch reconstructs strategy coordinates from the scrolled drawing rect
- confidence: sure

## Home and End move a grid span one cell instead of jumping to its bound
- where: src/react/AffordanceHandle.tsx:280 (AffordanceHandle)
- scenario: In a resizable four-column grid with 100px cells, focus the resize handle of a child spanning one column that can grow to four. End sends dx=3 with no point. The grid divides the magnitude by its pixel stride, treats it as one step, and grows the child to two columns. Home from four columns has the corresponding problem.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts, src/layout-types.ts
- size: design
- cause: drag delta carries both pixel movement and absolute-bound commands
- confidence: sure

## An armed hide can turn into a destroy when hide permission changes
- where: src/react/AffordanceHandle.tsx:88 (AffordanceHandle)
- scenario: Use a two-pane strip with `overshoot: 'hide'` and `resizeMode: 'neighbor'`. The left pane already has hide locked. Arm a hide of the right pane, then have the host lock its hide axis and let React update before releasing. The seam still renders with the same key but no bury descriptor. Its gesture retains the armed pane and calls commitBury with the new affordance, which interprets the missing hide action as destroy and unregisters the pane when destroy is unlocked. If the other pane can still hide, the action stays hide and can restore sizes before throwing at hideNode.
- evidence: read
- severity: high
- fix: src/layout/seam-bury.ts
- size: function
- cause: release uses stale arming with a live action and no permission recheck
- confidence: sure

## A memoized child can move behind its siblings when its parent rerenders
- where: src/react/ParentContext.tsx:62 (useChildRegistry)
- scenario: A Zone declares a memoized panel A first and a plain panel B second. Re-render the Zone with the same props for A and changed props for B. Reset clears A's registration for that pass even though A is still mounted. B reports, A is classified as imperative, and default reconciliation puts B before A despite their unchanged JSX order.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/useNodeBinding.ts
- size: design
- cause: render-local registry assumes all mounted children render on every parent pass
- confidence: sure

## A child that rerenders independently accumulates duplicate registry entries
- where: src/react/ParentContext.tsx:57 (useChildRegistry)
- scenario: Put a stateful widget under a Zone that rerenders its Panel on a timer while passing stable windease props. Each Panel render appends another report. The Zone does not rerender just because its descendant renders, so the reports accumulate until an unrelated Zone render clears them. Deduplication during reconciliation leaves the registry itself unbounded between resets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: append-only reports between parent renders
- confidence: sure

## A Suspense retry below Provider can mistake its own registration for a duplicate
- where: src/react/Provider.tsx:41 (Provider)
- scenario: Place a Suspense boundary inside Provider and mount a Zone with an explicit ID whose descendant suspends on first render. The Zone writes its registration before the descendant suspends. The boundary retries its uncommitted content after the promise resolves, without rerendering Provider. A new useId owner in the retry sees the abandoned registration with the same pass number, and useNodeBinding reports a duplicate instead of recovering the zone.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: provider render count is used as the identity of descendant render attempts
- confidence: likely

## Chrome dispatch skips the handler for an empty-string kind
- where: src/react/NodeRenderer.tsx:40 (resolveChrome)
- scenario: Create a node with the free-form kind `''` and supply a ChromeMap with a handler at `''`. The truthiness guard skips that handler and takes the default path, even though the store preserves the kind and the map contains an exact match.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check conflates an empty string with an absent kind
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx
<!-- done: 13 findings, files read: 6 -->
