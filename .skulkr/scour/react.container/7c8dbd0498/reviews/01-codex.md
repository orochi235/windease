## Chrome maps dispatch inherited object properties as handlers
- where: src/react/NodeRenderer.tsx:40 (resolveChrome)
- scenario: Create a visible node of kind `constructor` with an ordinary chrome map containing only `default`. The renderer invokes inherited `Object` instead of the fallback and returns a plain object React cannot render. Kind `__proto__` attempts to call a non-function.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited properties are treated as map entries
- confidence: sure

## Container retains every child ID it has ever displayed
- where: src/react/Container.tsx:505 (StoreContainer)
- scenario: Keep a dashboard container mounted while repeatedly closing and opening panels with fresh IDs. Every old ID remains in firstSeen, even if raise was never enabled. Memory grows with historical panels instead of live panels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordering cache has no eviction
- confidence: sure

## A drag preview remounts the chrome of content-sized panes
- where: src/react/Container.tsx:563 (StoreContainer)
- scenario: Start a same-container reorder using a DragHandle inside a pane with hints.sizing.w set to content. The normal branch nests NodeRenderer under MeasuredContent, but the preview branch replaces that subtree with a bare NodeRenderer. The handle that captured the pointer unmounts when the preview appears, and local chrome state is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview changes the chrome component hierarchy
- confidence: sure

## Any pointer can move or release an active affordance drag
- where: src/react/AffordanceHandle.tsx:149 (AffordanceHandle)
- scenario: Keep a finger on a resize seam, then touch the same seam with a second finger. The second press replaces the first finger's coordinates and starts the gesture over. Movement from either finger is then applied against the other finger's last position, and lifting either one ends the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture state tracks coordinates without owning a pointer ID
- confidence: sure

## Right-clicking and moving a seam resizes panes
- where: src/react/AffordanceHandle.tsx:131 (AffordanceHandle)
- scenario: Right-press a gutter and move slightly as the browser opens its context menu. The handler captures that press and dispatches resize deltas, although no primary drag started.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointerdown accepts secondary buttons
- confidence: sure

## Flow-mode reorder wrappers let the browser cancel touch drags
- where: src/react/Container.tsx:466 (StoreContainer)
- scenario: Set `hints.render: 'flow'` and `config.reorder: true` on a container in a scrollable page, then try to reorder a pane with a finger. The flow wrapper never applies the source's touch-action style. A swipe can scroll the page and cancel the pointer stream instead of dragging as the same setting does in placed mode.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flow rendering drops the reorder source's style
- confidence: sure

## Toggling fit leaves the drop target bound to a detached box
- where: src/react/Container.tsx:391 (StoreContainer)
- scenario: Toggle `fit` on a desktop Container with a fixed viewport and unchanged drop options. React replaces its container div when the frame appears or disappears. The drop-target effect still closes over the old element because its ref object and other dependencies stayed stable, so its bounds and child hit tests no longer describe the visible box.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: drop target is bound to an element whose identity is not observed
- confidence: sure

## Declarative Container accepts layout and gesture props it discards
- where: src/react/Container.tsx:260 (Container)
- scenario: Render a Container with Panel children, a designed viewport, and `fit="contain"`. It typechecks, but only the raw viewport dimensions are applied. The same path silently ignores view, overlay, affordances, and drop policy, among other props accepted by the same interface.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: both render modes share one props type
- confidence: sure

## Escape leaves the canceled drag holding pointer capture
- where: src/react/AffordanceHandle.tsx:228 (AffordanceHandle)
- scenario: Begin a seam drag with the mouse, press Escape while holding the button, and move over another pane. The gesture ends immediately but the handle still captures pointer events until physical release, so other panes cannot receive normal pointer targeting in the interim.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Escape clears drag state without releasing capture
- confidence: sure

## Releasing an armed seam can throw after the target is locked
- where: src/react/AffordanceHandle.tsx:81 (AffordanceHandle)
- scenario: Arm a strip's destroy bury, set the victim's destroy lock from the host before release, then release without a further move. The gesture checked the lock when it armed and does not recheck at commit. Unregistration throws LockedError, and finish exits before clearing the owner's active-affordance state. The hide path can also apply size restores before a newly added hide lock makes hideNode throw.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/layout/seam-bury.ts
- size: function
- cause: release uses a stale permission decision and active-state cleanup is after commit
- confidence: sure

## Memoized JSX children disappear from sibling-order reconciliation
- where: src/react/ParentContext.tsx:64 (useChildRegistry)
- scenario: Put a memoized panel A and an ordinary panel B inside a zone, then rerender the zone in the same JSX order with A's props unchanged. Reset clears A's report and React can skip A's render. Reconciliation only sees B and puts A after it as an imperative child, despite the declared order remaining A then B.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/useNodeBinding.ts
- size: design
- cause: sibling reports are only collected from children that render in the current pass
- confidence: sure

## Isolated child renders accumulate duplicate registry entries indefinitely
- where: src/react/ParentContext.tsx:57 (useChildRegistry)
- scenario: Mount a panel under a zone with an independently updating wrapper, such as one reading a context value from a provider inside the zone. Each update that rerenders the panel calls report again. If the zone itself does not render, the registry is never reset and retains one new record for each update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render reports append duplicates until the parent renders
- confidence: sure

## A second Provider over the same store can take over a live sibling's node
- where: src/react/Provider.tsx:41 (Provider)
- scenario: Mount two sibling Providers passing the same store, each with a Zone declaring the same explicit ID. The first Zone registers before commit, then the second Provider changes the shared pass number. The second Zone misidentifies the first Zone's registration as abandoned and takes it over instead of rejecting a duplicate. Both JSX owners can commit, and unmounting one can unregister the node the other uses.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: render passes are shared across distinct Provider instances using one store
- confidence: sure

## NodeRenderer does not mount nested strategies as the concepts guide promises
- where: src/react/NodeRenderer.tsx:66 (NodeRenderer)
- scenario: Render a store-driven tree through Root with a chrome handler that mounts its supplied children in a tray. Give a nested container a registered strip strategy. The guide says NodeRenderer mounts that strategy inside the placement rect, but it only recurses through NodeRenderer, so the strip never runs unless the handler mounts its own Container.
- evidence: read
- severity: medium
- fix: docs/concepts.md
- size: line
- cause: documentation assigns layout hosting to the chrome dispatcher
- confidence: sure

## Perpendicular arrows on a focused gutter cannot navigate panes
- where: src/react/AffordanceHandle.tsx:281 (AffordanceHandle)
- scenario: Under FocusProvider, focus a pane, Tab to a vertical-motion gutter, and press Left to navigate to a neighboring pane as documented. The handle leaves the key alone, but FocusProvider only handles spatial arrow keys whose target itself has data-node, and the gutter has no such attribute.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: keyboard navigation excludes gutter targets
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 15 findings, files read: 6 -->
