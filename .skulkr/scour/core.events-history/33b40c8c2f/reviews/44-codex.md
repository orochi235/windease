## An asynchronous gesture commit is accepted by the callback type and can edit after cancellation
- where: src/gesture.ts:20 (GestureOptions.commit), src/gesture.ts:188 (Gesture.release)
- scenario: Supply an async commit that awaits saving an edit and then applies it to the store. The void callback type accepts it. Release invokes it, detects the promise, and cancels with an exception, but the edit still runs when the await resolves, outside the gesture's undo transaction. The callback type should reject the async commit before it can run.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback accepts async functions
- confidence: sure

## A bare split preview sizes a floated source using its temporary floating size
- where: src/layout-node-adapter.ts:619 (runStrategyWithOptions)
- scenario: Float a pane with floatNode at a new size, keeping a different prior preferredSize, then drag it onto a strip to split without drop.wrap. The preview builds the incoming half from the pane's current hints, while splitInto calls prepareFloatWrap and restores the prior size before laying out the two children. A split strip honoring preferredSize therefore previews one division and commits another.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: source dock sizing projected only for the wrapped path
- confidence: sure

## The direct layout adapter inserts an incoming child that the host's child filter excludes
- where: src/layout-node-adapter.ts:455 (runStrategyWithOptions), src/layout-node-adapter.ts:478 (runStrategyWithOptions)
- scenario: Use includeChild to lay out panels of a selected kind and preview a registered pane of another kind arriving from a different parent. The direct helper applies the filter to incumbent children, then synthesizes and inserts the excluded arrival. A ContainerHost configured with the same filter leaves its layout alone. The direct entry point should apply the filter to this incoming pane too.
- evidence: read
- severity: medium
- size: line
- cause: preview filter limited to same-parent sources
- confidence: sure

## Splitting a pane onto itself reports a successful one-pane preview
- where: src/layout-node-adapter.ts:451 (runStrategyWithOptions)
- scenario: A host previewing a pointer over pane edges passes the dragged pane's own ID as split.ontoId. The parent projection retains that ID as the replacement slot. The split helper then sees two children with the same key, both presence checks succeed on the same rect, and the adapter publishes the resulting one-pane geometry with isPreview true. This invalid target should leave the ordinary layout in place.
- evidence: read
- severity: low
- size: line
- cause: missing distinct source and target check
- confidence: sure

## A split preview moves a hidden pane's slot but leaves its pin at the old index
- where: src/layout-node-adapter.ts:264 (projectDropChildren)
- scenario: A parent has visible panes A and B followed by hidden pane H pinned at index 2. Preview splitting A onto B in that parent. The resulting parent order has the split wrapper then H, so H's pin is clamped to 1 on commit. The preview reports H after one visible item but still passes placement.pinned = 2 to a custom strategy that uses the hidden pane's held slot.
- evidence: read
- severity: low
- size: line
- cause: projected pins applied only to visible items
- confidence: sure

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
<!-- done: 5 findings, files read: 13 -->
