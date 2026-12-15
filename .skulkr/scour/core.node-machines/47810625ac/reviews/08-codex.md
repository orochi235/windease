## The core pixel-ratio observer reads browser globals and registers DOM listeners
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host imports the observer from the core entry point and subscribes in a browser → the core function reads window.devicePixelRatio, creates a MediaQueryList, and binds its change listener. These reads and writes belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: design
- cause: browser observation implemented in a core module
- confidence: sure

## Applying a resolved reorder can reorder the node in a different container
- where: src/move.ts:104 (applyMove)
- scenario: A host resolves a reorder to preview it, then another action moves the pane to another container while the preview is open → applying the saved plan reorders that pane at the old destination index in its new container. The plan's parentId should constrain where the operation applies, as fromParentId already does for transfers.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: line
- cause: reorder ignores the plan's parent
- confidence: sure

## Keyboard moves bypass controlled child order
- where: src/move.ts:104 (applyMove)
- scenario: A React Container supplies onChildOrderChange because the application persists its pane order → a pointer drop calls the owner without writing the store, but Shift+Arrow on the same pane writes childOrder or reparents directly and never calls the owner. The app can lose the keyboard arrangement when it renders or restores its authoritative list.
- evidence: read
- severity: medium
- fix: src/move.ts, src/react/focus/FocusProvider.tsx, src/dnd/DragEngine/engine.ts
- size: design
- cause: keyboard commit lacks the registered order controls
- confidence: sure

## A saved move plan can throw when a lock changes after resolution
- where: src/move.ts:104 (applyMove)
- scenario: A host previews a transfer, then the destination becomes accept-locked before confirmation → applyMove rechecks the destination strategy and config but proceeds to moveNode, which throws LockedError instead of refusing the now-blocked transfer. A saved sibling reorder similarly throws if its parent gains an arrange lock.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: apply rechecks only configurable acceptance and source membership
- confidence: sure

## Reapplying a declared pin throws after sibling removal compacts its slot
- where: src/reconcile.ts:70 (reconcilePinned)
- scenario: A three-pane preset declares its last pane pinned at index 2. Removing one of the other panes preserves the survivor's pin at index 1, then the surviving pane reconciles its unchanged pinned={2} prop → setPinned throws PinIndexError against the two-child order instead of retaining the reachable pin.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: declarative reconciliation retries the original absolute index after compaction
- confidence: sure

## Omitting a declared inner config deletes live options the declaration never owned
- where: src/reconcile.ts:137 (configPatch)
- scenario: A page wrapping a grid declares inner: { resizable: true }, and a gutter drag writes inner.tracks. The host removes its inner declaration on the next render → reconcile deletes the entire live inner bag and loses the user-sized tracks. Keeping an empty inner object removes only resizable and preserves the track edits.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: deletion bypasses the nested declaration diff
- confidence: sure

## A layout preview can declare a split and a cell drop at the same time
- where: src/layout-types.ts:331 (LayoutPreview)
- scenario: A custom host constructs a preview with both split and cell, or passes the old insertIndex when switching an insert preview to split → the object typechecks, but the host takes the split path and ignores the cell and index. The type should express the mutually exclusive preview variants so the host catches the contradictory request at construction.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: mutually exclusive drop modes share one optional-field object
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 7 findings, files read: 12 -->
