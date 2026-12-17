## A machine registered in two stores routes transitions through only the last store
- where: src/fsm.ts:186 (Machine[OWN])
- scenario: Register the same mounted node in two stores, then show it in the second store → both stores' lifecycle observers run but only the second store owns the transaction. If the second store rolls back, the first store can already have emitted a transition and invalidated its record. Unregistering from the second store also clears ownership while the first still holds the machine. Sharing should be rejected before registration commits, or each store must have independent machines.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/write.ts
- size: design
- cause: ownership is overwritten without checking the existing registration
- confidence: sure

## A history transaction can consume an undo step for unchanged plain data
- where: src/history.ts:31 (sameTransactionSnapshot)
- scenario: Push `{ min: size, max: size }` with both fields pointing at the same immutable size object. End a no-op transaction with the JSON-round-tripped snapshot → it adds an undo step and discards any redo tail. Starting with the round-tripped snapshot and ending with the shared version skips the push. The transaction's plain-data comparison should give the same result for the same values in both directions.
- evidence: read
- severity: medium
- size: function
- cause: cycle tracking permits only one right-side object per left-side object
- confidence: sure

## Attaching a machine during its first notification can deliver a rolled-back transition
- where: src/fsm.ts:137 (Machine.advance)
- scenario: Subscribe to a newly created node's lifecycle. In the subscriber for the first show, register the node and start a transaction that hides it and then throws. The owned hide appends into the standalone show notification's pending array because that array is already nonempty. The store rolls back the hide, but the standalone loop still reports it to subscribers. A rolled-back transition must never reach a public listener.
- evidence: read
- severity: medium
- size: function
- cause: the owned and standalone paths share a transition queue across ownership changes
- confidence: sure

## Returning to the same state makes a stale machine entry callback run again
- where: src/fsm.ts:156 (Machine.announce)
- scenario: Register a node with a custom lifecycle Machine and a visible entry callback, then in one store transaction show, hide, and show it. The two queued show announcements both see the final visible state and each calls the visible entry callback. The first entry was superseded, just as it would be for a show followed by a hide, and should not initialize resources for the final visible state.
- evidence: read
- severity: medium
- size: function
- cause: deferred entry checks a state value and a per-send queue position instead of transition identity
- confidence: sure

## A strip registered under an alias can resize a locked descendant
- where: src/layout-node-adapter.ts:111 (isLayoutStrip)
- scenario: Register stripStrategy under an application name such as `columns` for an outer row with a nested strip pane containing a visible resize-locked child. Drag the outer gutter → the nested pane never receives the propagated resize lock because its parent uses an alias, and the locked child changes extent. The equivalent layout under the name `strip` holds the nested pane. An alias for the nested strip also breaks propagation and invalidation through it.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: function
- cause: resize lock projection recognizes a registration key instead of the resolved strategy
- confidence: sure

## A throttled layout applies descendant resize locks before publishing the descendant
- where: src/layout-node-adapter.ts:120 (hasLockedStripDescendant)
- scenario: Hold lifecycle publication with a dwell, then hide a resize-locked grandchild in a nested strip. The grandchild stays visible in the published layout, but a fresh outer layout traverses truth, ignores it as hidden, and exposes resize travel while it is still rendered. Showing a locked grandchild creates the opposite mismatch. The projected lock should follow the same tree as the layout it constrains.
- evidence: read
- severity: medium
- size: function
- cause: published layout items are augmented by a truth-only descendant traversal
- confidence: sure

## A same-parent drop tests the child filter against its old cell
- where: src/layout-node-adapter.ts:189 (previewFilterChild)
- scenario: Use a ContainerHost filter that draws only children whose grid placement is in the left column. Drag one of those children to a cell in the right column within the same grid → preview admission still tests its old left-column placement and draws the moved child, but after the cell patch publishes the filter excludes it. The reverse move can be suppressed for the same reason. A cell preview should test the prospective placement against the filter.
- evidence: read
- severity: medium
- size: function
- cause: filter projection returns same-parent nodes before applying the placement change
- confidence: sure

## Headless layout filters can mutate the store during layout
- where: src/layout-node-adapter.ts:575 (runStrategyForContainer)
- scenario: Pass an includeChild callback to the exported helper that updates a child's meta before returning true. The callback commits during layout, potentially notifying listeners while the projection still holds the old children. The same callback through ContainerHost is refused with policy-mutation and defaults to inclusion, as documented for includeChild. The headless entry point should enforce the same rule for ordinary and preview filters.
- evidence: read
- severity: medium
- size: function
- cause: the public helper forwards the raw filter without the store policy guard
- confidence: sure

## Wrapped stacks preview an arrival with the wrong selected tab
- where: src/layout-node-adapter.ts:704 (runStrategyWithOptions)
- scenario: Mount pageStrategy(stackStrategy) with an assigned page and `inner: { show: 'dropped', activeId: 'existing' }`. Preview inserting another pane on that page through the full layout path → selection still points to the existing pane because the adapter checks top-level `show` and only writes a top-level `activeId`. The committed move selects the arrival through the wrapped stack's inner config.
- evidence: read
- severity: medium
- size: function
- cause: preview recognizes the wrapped stack but bypasses its option and patch projection
- confidence: sure

## Release reports a commit when the commit callback declines the target
- where: src/gesture.ts:197 (Gesture.release)
- scenario: An AffordanceHandle arms a pane for burial, but its final canCommitBury check returns false on release. Its commit callback returns without writing anything, and Gesture.release still returns true and calls onEnd with 'commit'. The gesture's outcome should report cancellation when its final operation declined the target.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/useGesture.ts, src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: the commit callback has no way to signal refusal
- confidence: sure

## The gesture commit type accepts asynchronous writes after a canceled release
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: Construct a Gesture whose commit is an async callback that awaits an application confirmation then writes to the store. It typechecks as a void callback. Release starts the async function, throws async-store-callback, and reports cancellation, then the continuation still writes outside the release's undo scope when confirmation resolves. The direct Gesture API should reject that callback at compile time, as the generic HistoryController restore API does.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: a void callback type accepts Promise-returning functions
- confidence: sure

## A pager's child filter sees the arrival's source page during preview
- where: src/layout-node-adapter.ts:190 (previewFilterChild)
- scenario: A host on page 1 uses an includeChild filter for placement.page equal to 1. Drag a pane with page 0 from another assigned pager to it → the adapter rejects the preview using the original page even though the destination's land hook writes page 1 and makes the pane visible after the drop. The child filter should see the same destination page that the acceptance projection and commit use.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: destination filter projection updates membership and cell but omits assigned-page placement
- confidence: likely

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 12 findings, files read: 13 -->
