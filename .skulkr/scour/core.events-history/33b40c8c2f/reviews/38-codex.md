## The default window release watcher misses pointer events stopped by descendants
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Follow the README custom seam example and omit options. If pointer capture is lost and the pointer is released over a nested widget that calls stopPropagation on pointerup, the window bubble listener never sees it. The seam stays active and retains its listeners. The built-in seam passes capture: true for its equivalent fallback and sees the same release.
- evidence: read
- severity: medium
- size: line
- cause: the safety net defaults to the bubbling phase
- confidence: sure

## Gesture callback types accept async commits that can mutate after cancellation
- where: src/gesture.ts:18 (GestureOptions)
- scenario: Use an async custom gesture commit that awaits confirmation before calling a Store mutator. It typechecks as a void callback. Release starts the callback, throws the synchronous-contract error, and reports cancel, but the continuation can still change the store once the confirmation resolves. The same problem applies to an async undo.transact implementation whose first await occurs after it calls apply. The callback types should reject those promises at the call site.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: TypeScript permits promise-returning functions in void callback slots
- confidence: sure

## Split preview omits the measured preferred size that a floating replacement inherits
- where: src/layout-node-adapter.ts:280 (projectDropChildren)
- scenario: Split a floating pane sized from live content, with no preferredSize or fixed placement size. The projected wrapper strips the content sizing hint and passes no replacement preferred size to the parent strategy, so the parent measures the split slot using its default extent. The commit uses prepareFloatWrap to take the measured natural size of the pane and writes it as the wrapper's preferredSize. The preview and the resulting wrapper can occupy different rectangles.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: preview does not project the floating wrapper's size transfer
- confidence: sure

## A refused gesture release can erase redo without making an edit
- where: src/gesture.ts:185 (Gesture.release)
- scenario: Wire a default HistoryController to Store transaction.begin and transaction.end as in docs/concepts.md, make two edits, and undo one. Arm a gesture with a transaction label, then revoke a host permission without changing the store before releasing. Release opens the transaction before checking permits, cancels without writing, and still emits transaction.end. History pushes the unchanged snapshot and truncates the redo tail. The release that was already forbidden should leave redo available.
- evidence: read
- severity: medium
- size: function
- cause: undo transaction opens before an already-refused target is screened out
- confidence: sure

## Split preview sends the parent strategy stale pin indices
- where: src/layout-node-adapter.ts:301 (projectDropChildren)
- scenario: In a pin-enabled container ordered [a, b, c], pin c at index 2 and split a onto b. After the split, c occupies index 1 and the store clamps its pin to 1. The acceptance projection also reports pin 1, but the layout preview sends the ordinary projected c item with pin 2. A custom strategy that maps held indices to slots can draw a different slot on hover than it draws after drop.
- evidence: read
- severity: low
- size: line
- cause: split projection rewrites the wrapper's pin only
- confidence: sure

## Split previews size torn tabs using a floating size that the drop restores
- where: src/layout-node-adapter.ts:580 (runStrategyForContainer)
- scenario: Tear out a tab whose preferred width was 160 so it floats at width 320 with a saved size record. Split it onto another pane without drop.wrap, using a hint-sized strip. The split preview uses the still-floated preferred width to lay out the source half. The split commit runs prepareFloatWrap.applyMetadata, which gives the source its preferred width of 160 back inside the split. The preview divider can land at a different position from the committed divider.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: the source half is laid out before projecting dock metadata
- confidence: sure

## A promoted content-sized pane loses its existing measurement in the drop preview
- where: src/layout-node-adapter.ts:289 (projectDropChildren)
- scenario: Drag one child out of a two-pane autoUnsplit group into its grandparent. The surviving child asks for content sizing and the old group's host has measured it. projectDeparture gives the adapter a survivor record whose parentId has already been rewritten to the grandparent. The grandparent's measurement map has no survivor entry yet, and measuredPreviewSize sees equal parent IDs and never asks the old host. The drop acceptance projection can read that existing measurement, while the visual preview falls back to a different size.
- evidence: read
- severity: medium
- size: function
- cause: projected membership replaces the measurement's source parent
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

<!-- done: 7 findings, files read: 13 -->
