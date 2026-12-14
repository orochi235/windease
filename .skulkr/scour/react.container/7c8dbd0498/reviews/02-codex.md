## A chrome map can dispatch inherited object methods as renderers
- where: src/react/NodeRenderer.tsx:38 (resolveChrome)
- scenario: A node has kind `constructor` and the app passes an ordinary chrome map with a default handler. The lookup calls the inherited Object constructor with the chrome arguments, returning an object React cannot render. The default handler should run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited property lookup
- confidence: sure

## Container retains every child and preview source ID it has encountered
- where: src/react/Container.tsx:504 (StoreContainer)
- scenario: A long-lived container repeatedly opens and closes documents with unique IDs, or previews drops from transient nodes. The first-seen map grows with the lifetime total, even with raising disabled, while the rendered set stays small. Entries should expire when their DOM slots are no longer needed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-seen map without eviction
- confidence: sure

## Same-parent preview remounts content-sized drag sources
- where: src/react/Container.tsx:552 (StoreContainer)
- scenario: A pane with content sizing has a DragHandle in its chrome. An accepted same-parent preview replaces the pane's MeasuredContent child with a bare NodeRenderer, unmounting the actual pressed handle and its local component state while the drag is in progress. The existing chrome subtree should stay mounted through preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview changes the chrome subtree shape
- confidence: sure

## Auto-measured scroll layouts repeatedly resize their own viewport
- where: src/react/Container.tsx:386 (StoreContainer)
- scenario: Use the documented scroll wrapper without a fixed viewport, with a 100px-wide wrapper and a horizontal scroll-mode strip holding 200px of fixed panes. Container measures its own 100px box, then grows it to 200px from the reported overflow. It now measures 200px, reports no overflow and goes back to 100%, restarting the cycle. The layout viewport should stay at the visible width while the content extent stays 200px.
- evidence: read
- severity: high
- fix:
- size: design
- cause: measuring the box sized from overflow
- confidence: sure

## Enabling fit leaves the drop target registered on the old element
- where: src/react/Container.tsx:391 (StoreContainer)
- scenario: A mounted drop target with a fixed viewport toggles fit from unset to contain with the same drop options. The new frame remounts the inner element, but useDropIntentTarget's effect still holds the previous element because its dependencies contain the stable ref and unchanged options. Drag hit-testing should follow the new fitted element.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM replacement without rebinding
- confidence: sure

## Declarative children implicitly attach to the wrong store parent
- where: src/react/Container.tsx:269 (DeclarativeContainer)
- scenario: Render a Panel without an explicit parentId inside a Container whose parentId identifies an existing dock. The rendered box names the dock, but the Panel reads the surrounding ParentContext and attaches to an outer preset or becomes a root. It should attach to the declarative Container's dock.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing parent scope
- confidence: sure

## Content-sized panes cannot enter a packer without a fallback size
- where: src/react/Container.tsx:517 (StoreContainer)
- scenario: Add a visible shelf pane with content sizing on both axes and intrinsically sized chrome, as supported by the content-sizing API. Shelf withholds it because it has neither natural size nor preferredSize. Container returns before mounting MeasuredContent, so the initial measurement never arrives and the pane stays absent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement depends on a placement that requires measurement
- confidence: sure

## A child registry accumulates repeated reports while its parent is idle
- where: src/react/ParentContext.tsx:57 (useChildRegistry)
- scenario: A child preset re-renders through a parent-independent context subscription while its zone has stable props and store records. Each render pushes another report into the zone's registry until the zone itself renders, so a long-lived zone can accumulate an unbounded list of reports for one child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate render reports appended without a bound
- confidence: sure

## Memoized children lose their declared sibling order when a sibling renders
- where: src/react/ParentContext.tsx:62 (useChildRegistry)
- scenario: A zone has a memoized first Panel and a second Panel whose prop changes when the zone re-renders. Reset clears both reports and the first Panel bails out of rendering. Reconciliation sees only the second Panel and appends the first as if it were an imperative child, reversing the zone's JSX order.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/useNodeBinding.ts
- size: design
- cause: render-local reports treated as the full child list
- confidence: sure

## Two providers sharing a store can treat a live duplicate as abandoned
- where: src/react/Provider.tsx:41 (Provider)
- scenario: Mount two sibling Providers over the same Store, each with a Panel of the same explicit ID. The first panel registers during render before either provider commits. The second provider advances the shared store's render pass, so its panel takes over the first panel's registration as abandoned instead of reporting the duplicate. Unmounting either panel then removes the node used by the other.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: store-wide render pass conflates provider instances
- confidence: sure

## A secondary mouse press starts a resize or move
- where: src/react/AffordanceHandle.tsx:131 (AffordanceHandle)
- scenario: Right-press a desktop title affordance or a strip gutter and move before release. The handle captures the pointer and dispatches drag updates, changing the window or pane when the user was trying to open a context menu. Only a primary-button press should begin the gesture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointer button ignored
- confidence: sure

## A second touch can move or commit the first touch's affordance gesture
- where: src/react/AffordanceHandle.tsx:149 (AffordanceHandle)
- scenario: One finger presses a gutter and a second lands on that same gutter. The second press overwrites the first position, and subsequent moves from either pointer compute deltas from the other's coordinates. Lifting either finger can finish or commit while the initiating finger is still down. One pointer should own the gesture until it ends.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer identity missing from gesture state
- confidence: sure

## A frozen grid seam treats scroll displacement as resize travel
- where: src/react/AffordanceHandle.tsx:169 (AffordanceHandle)
- scenario: Scroll horizontally until a frozen column's track seam has been shifted 120 layout pixels, then move its handle 1px. The reported absolute pointer position uses the shifted affordance rect, while draggedTracks subtracts the original unscrolled seam center. The track grows by roughly 121px or jumps to its clamp instead of growing by roughly 1px.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: sticky display coordinates used as layout coordinates
- confidence: sure

## Home and End move a grid span by one cell
- where: src/react/AffordanceHandle.tsx:281 (AffordanceHandle)
- scenario: Focus the horizontal span handle of a grid item spanning three 100px cells that can span up to six. End computes a difference of three in span units and dispatches it as dx. The grid converts dx from pixels to cells and advances by one, landing at four instead of six. Home has the same problem in reverse.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: design
- cause: bound values and drag deltas use different units
- confidence: sure

## A bury can throw or restore sizes after its target becomes locked
- where: src/react/AffordanceHandle.tsx:79 (AffordanceHandle)
- scenario: Arm a strip gutter to hide a pane, then have the app set that pane's hide lock before pointerup or Enter. The armed target survives the render because the lock does not remove the resize handle. Release calls commitBury without checking eligibility again, restores placement sizes, and then hideNode throws. The gesture should refuse the commit before changing sizes. On the pointer path the throw also skips the inactive notification at line 188, leaving the container marked as resizing.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/layout/seam-bury.ts
- size: function
- cause: eligibility checked when arming only
- confidence: sure

## Declarative Container silently drops its view and fit props
- where: src/react/Container.tsx:269 (DeclarativeContainer)
- scenario: Pass a 720×480 viewport and fit="contain" to a Container that receives preset JSX children. The props type accepts this combination, but the branch outputs the unscaled 720×480 box without the fitting frame. A supplied view is likewise ignored. The declared presentation props should work or the type should disallow them in this branch.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared props accepted by a branch that discards them
- confidence: sure

## Drop insertion under raise uses stable DOM order after visual order changes
- where: src/react/Container.tsx:507 (StoreContainer)
- scenario: In a horizontal strip configured with raise="click", start with A, B, C and click A. Layout places B, C, A, but the DOM stays A, B, C. Drag an external pane over the seam between B and C. The default hit-test sees A's later midpoint first and resolves an insertion before A in DOM order, rather than at the B/C seam the user sees.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: drop hit-test assumes DOM order follows layout order
- confidence: sure

## A close button can make the bubbling click-raise throw
- where: src/react/Container.tsx:347 (StoreContainer)
- scenario: In a desktop with raise="click", a custom chrome close button calls store.unregisterNode(id) from its click handler. The same event bubbles to the pane wrapper before React removes it. The wrapper calls store.raise(id), which requires the now-missing node and throws. Click-raise should skip a pane that no longer belongs to the container.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: click handler assumes the child still exists
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 18 findings, files read: 6 -->
