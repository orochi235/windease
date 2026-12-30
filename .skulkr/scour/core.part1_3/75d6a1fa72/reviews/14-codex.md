## Transaction history drops changes to aggregate error details
- where: src/history.ts:91 (sameSnapshotData)
- scenario: An import tool keeps a failed batch's AggregateError in its immutable history snapshot. A retry creates a new AggregateError at the same call site with the same message and cause, but with errors for a different set of files. The transaction comparison ignores AggregateError.errors and discards the retry snapshot, so current() still describes the previous files.
- evidence: read
- severity: medium
- size: function
- cause: Error comparison omits error-specific data
- confidence: sure

## Transaction history discards changes to display order stored in records
- where: src/history.ts:110 (sameSnapshotData)
- scenario: A report editor stores column definitions in a record and renders them with Object.keys. Reordering the columns from { name, status } to { status, name } in a transaction preserves the keys and values but changes their enumeration order. The comparator treats both snapshots as equal, so history keeps the old order and provides no undo step for the reorder.
- evidence: read
- severity: medium
- size: line
- cause: own keys are compared without their enumeration order
- confidence: sure

## A zero-width collapsed descendant can block its ancestor's resize seam
- where: src/layout-node-adapter.ts:542 (hasLockedStripDescendant)
- scenario: Use collapse() and put an empty, resize-locked tray beside a visible pane in a nested strip. The inner layout removes the tray from the row and gives it zero extent. The ancestor lock walk still counts the tray, including in its viewport-aware branch, which removes only IDs in placedOf().unplaced and leaves placedOf().shut in the candidate list. A seam resizing the nested strip is blocked by a tray that occupies no space.
- evidence: read
- severity: medium
- size: function
- cause: collapsed slots are treated as panes a seam can resize
- confidence: sure

## A zoomed pane's aspect hint can falsely block an ancestor's horizontal resize
- where: src/layout-node-adapter.ts:574 (hasLockedStripDescendant)
- scenario: A horizontal strip contains another horizontal strip configured with crossAlign: 'center' and zoom set to its child, a vertical strip with an aspect hint and no turn. The vertical strip uses overflowMode: 'unplaced' and its height leaves a resize-locked pane unplaced. The zoomed layout fills both axes, so moving the outer horizontal seam leaves the vertical strip's height and its admission unchanged. The lock walk applies ordinary aspect sizing to the zoomed child anyway, assumes its height can change, and lets the unplaced pane veto the seam.
- evidence: read
- severity: low
- size: function
- cause: ordinary cross-axis shape is applied to a zoomed slot
- confidence: sure

## Adding an icon strip disables resize handles on unrelated desktop windows
- where: src/layout-node-adapter.ts:352 (itemIn)
- scenario: A resizable desktop window is itself a strip containing a resize-locked pane. With desktopStrategy() the window has desktop resize handles. Switch the desktop to desktopStrategy(stripStrategy) to tile its icons and leave the window open and unminimized. The adapter sees the wrapped row and gives the window a synthetic resize lock even though the icon row never receives that window. Desktop resizeEdges then hides every resize handle on the window.
- evidence: read
- severity: medium
- size: function
- cause: nested strip locks are projected without checking membership in the outer row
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
