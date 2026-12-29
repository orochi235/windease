## History drops changes to object sharing within a snapshot
- where: src/history.ts:31 (sameTransactionSnapshot)
- scenario: A document snapshot has a Map keyed by a record also exposed at selection. In a transaction replace selection with a separate record with the same fields. The comparison treats the two snapshots as equal even though map.has(selection) changes from true to false. The transaction gets no undo entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cycle tracking permits one object to match multiple distinct objects
- confidence: sure

## History drops changes to a regular expression's matching position
- where: src/history.ts:42 (sameTransactionSnapshot)
- scenario: Use HistoryController for an editor's search state and store a global RegExp in each snapshot. After a find-next transaction, push the new expression with the same pattern and flags and the new lastIndex. History skips the step, so undo cannot restore the prior search position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the shared RegExp comparison ignores lastIndex
- confidence: sure

## A second view can disable resize-lock propagation in a strip
- where: src/layout-node-adapter.ts:307 (stripOver)
- scenario: Attach a host that maps the root's strategy ID to a horizontal strip with neighbor resizing. Its first pane is itself a strip with a visible resize-locked child. Attach a second view of the root that maps the same ID to grid. The first host still lays out and dispatches strip seams using its own registry, but the lock projection takes the newest host's grid and skips the descendant check. Dragging in the first view can resize the locked subtree.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: parent arrangement lookup overrides the layout caller's registry
- confidence: sure

## An aspect-shaped nested strip can bypass a descendant resize lock
- where: src/layout-node-adapter.ts:483 (hasLockedStripDescendant)
- scenario: In a horizontal strip with crossAlign center, put a square aspect-shaped pane containing a vertical strip with overflowMode unplaced. At 100px wide and tall the inner strip fits one 75px child and withholds a second 75px resize-locked child. The ancestor exposes its seam because the inner axis is vertical. Dragging the seam to widen the square to 175px also increases the vertical viewport to 175px, bringing the locked pane into the resize the guard was meant to prevent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis overflow pruning accounts for rotation but omits aspect-driven sizing
- confidence: sure

## A narrow second view can expose an ancestor seam beside a locked pane in a wider view
- where: src/layout-node-adapter.ts:484 (hasLockedStripDescendant)
- scenario: A horizontal strip holds a nested vertical strip with overflowMode unplaced. Two hosts draw the nested strip. The first is 200px tall and shows both 75px panes, including a resize-locked second pane. The newer host is 100px tall and withholds the second pane. The ancestor consults only the newer viewport, so it lets the seam change the width of the locked pane still shown in the first view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant membership spans views but overflow pruning reads one viewport
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts
<!-- done: 5 findings, files read: 8 -->
