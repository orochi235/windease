## An async undo restore can apply after history has rejected the undo
- where: src/history.ts:89 (HistoryController.visit)
- scenario: A history-backed editor uses an async restore callback to load a document before hydrating it. The callback typechecks as returning void. Undo calls it, rejects its promise return synchronously and resets the cursor, but the restore resumes after loading and hydrates the older document with push suppression already lifted. The document and history cursor can diverge and a restore-triggered push can discard redo.
- evidence: read
- severity: medium
- fix: src/errors.ts, src/history.ts
- size: design
- cause: void callback accepts promises and validation happens after invocation
- confidence: sure

## The release watcher misses events stopped by descendant handlers
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom seam follows the README and installs watchRelease with default options. Capture is lost, and the pointer is released over a nested control whose pointerup handler stops propagation. The bubble listener on window never runs, leaving the seam armed and its fallback listeners attached. A window capture listener would observe that release before it reaches the control.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: line
- cause: fallback listens in the bubble phase by default
- confidence: sure

## An unsubscribed gesture listener can still run during the current notification
- where: src/gesture.ts:259 (Gesture.notify)
- scenario: One gesture subscriber switches tools and tears down a second subscriber during a state notification without changing the gesture. The second subscriber still receives that notification from the copied array and can write to the disposed tool. Unsubscribing before delivery should prevent that call.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: line
- cause: notification uses a snapshot without checking live membership
- confidence: sure

## An async gesture commit runs after the release reports cancellation
- where: src/gesture.ts:176 (Gesture.release)
- scenario: A custom seam supplies an async commit to await host confirmation before calling the store mutation. The callback typechecks, and release invokes it, detects the returned promise and ends the gesture as canceled. Once confirmed, the callback still mutates the store after the undo transaction has closed and after onEnd received cancel.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/react/useGesture.ts
- size: design
- cause: void commit accepts async implementations
- confidence: sure

## A split of the active tab can preview an unrelated tab
- where: src/layout-node-adapter.ts:320 (runStrategyForContainer)
- scenario: In a stack ordered A, B, C with activeId B and fallback next, a host with a custom tab strip previews splitting B onto C by targeting C's tab. The projection removes B but leaves activeId pointing at B, so the stack selects A and emits no slot for C. The commit instead selects the replacement for C through B's next-tab fallback. The preview should show the split that becomes active on release.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: only insert previews simulate departure fallback
- confidence: sure

## A split preview can draw inside a group the drop will dissolve
- where: src/layout-node-adapter.ts:213 (projectDropChildren)
- scenario: A parented strip with autoUnsplit contains source A and target B. Split A onto B. The preview treats A's departure as a plain removal, models the strip as dissolving before the wrapper exists, and lays out the split in the strip's current viewport. The actual operation installs the wrapper first and the final removal lifts that wrapper into the old strip's parent. For a strip with padding or a different outer slot, the half shown before release differs from its landed bounds.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: departure projection omits the wrapper insertion and its subsequent promotion
- confidence: likely

## A hidden survivor keeps a stale reveal slot when an insert dissolves its group
- where: src/layout-node-adapter.ts:256 (projectDropChildren)
- scenario: A strip has a group with autoUnsplit containing one visible pane and one hidden pane. Drag the visible pane out into the strip before the group. The preview substitutes the hidden survivor for the group and calculates its old gap, but stores the survivor ID while the projection's order still uses the group ID. The later gap adjustment cannot find the hidden child and the reveal handle stays one visible slot too early. The committed layout places it after the arriving pane.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: hidden gap tracking mixes the survivor ID with the replacement slot ID
- confidence: sure

## A placement-only insert can move panes without marking the layout as a preview
- where: src/layout-node-adapter.ts:410 (runStrategyForContainer)
- scenario: A custom grid-like layout uses a child's explicit cell and otherwise places it by index. Give its first child a cell in column 2, then hover an ordinary insert at that child's existing index. The insert preview clears the cell and moves the pane to column 0, as the committed insert does. The unchanged index prevents the geometry comparison, leaving isPreview unset and the host treating the visibly changed layout as ordinary.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: geometry comparison is gated on a child-order change
- confidence: sure

## A headless cell preview can ignore the destination cell for a custom strategy
- where: src/layout-node-adapter.ts:365 (runStrategyForContainer)
- scenario: A custom strategy offers cell drops and lays out its items from placement.cell. For a cell preview, the adapter splices or retains the source but leaves its cell untouched. A same-parent drag keeps drawing the old cell, and an incoming pane is auto-placed. The commit writes the destination cell. The built-in grid answers correctly by applying a second projection itself.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/preview-items.ts, src/layout/grid/strategy.ts
- size: design
- cause: cell placement is projected only by strategies that implement their own preview handling
- confidence: likely

## The core entry point wires the pixel-ratio observer through a non-adapter module
- where: src/index.ts:298 (observePixelRatio export)
- scenario: An application uses the documented observePixelRatio import from the core barrel. The export resolves to src/pixel-ratio.ts, which reads window.devicePixelRatio and uses window.matchMedia from outside src/react and the *-dom.ts adapters. The core entry point should route this browser-only API through a DOM adapter, as it does for observeFit and watchRelease.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio.ts, src/pixel-ratio-dom.ts
- size: line
- cause: browser observer is wired through a core source module
- confidence: sure

## The slow grid preview reports acceptance after capacity is exhausted
- where: src/layout-node-adapter.ts:432 (runStrategyForContainer)
- scenario: A one-item grid already contains A and receives an incoming preview for B. The adapter splices in B and trusts layout's isPreview true, even though the grid's fast getDropPreview path checks capacity, rejects B, and draws the current grid. A headless caller can observe this directly, and a host carrying a full insertOrder also bypasses the fast path. Both paths should report the same capacity decision.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/grid/strategy.ts
- size: function
- cause: the canonical preview path trusts a flag set without checking capacity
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
src/layout-node-adapter.ts

<!-- done: 11 findings, files read: 12 -->
