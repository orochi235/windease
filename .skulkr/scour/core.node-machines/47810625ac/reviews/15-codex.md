## Pixel-ratio observation reads browser state from the core
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host uses the observer shown in the headless guide. The core module reads window.devicePixelRatio and registers a MediaQueryList listener through window.matchMedia. These browser operations belong in a DOM adapter under the core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser observation implemented in a core module
- confidence: sure

## Resolution offers a keyboard transfer that controlled departure always refuses
- where: src/move.ts:135 (resolveMove)
- scenario: A tab is the only child of an auto-pruning group whose parent has controlled child order. Resolve a directional move to a pane in another root and supply orderControlFor as FocusProvider does. Resolution returns a plan and the caller consumes the key, but applyMove refuses because pruning would rewrite the controlled ancestor. A menu using the documented plan check also offers an action that cannot run.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: controlled departure checked only at commit
- confidence: sure

## Applying a sibling move ignores the host's current reorder permission
- where: src/move.ts:172 (applyMove)
- scenario: A host previews a sibling move while its flow container preserves store order. It switches to declared JSX order before confirmation and passes the same live allowsSiblingReorder callback to applyMove. The callback now returns false, but applyMove still reorders the store, so the declaration can undo that write on the next reconcile.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: line
- cause: applyMove drops allowsSiblingReorder
- confidence: sure

## A deferred keyboard move can move a pane after it has been hidden
- where: src/move.ts:175 (applyMove), src/move.ts:201 (applyMove)
- scenario: A host previews a directional move, then a view command hides the source pane before the user confirms. Hiding leaves membership and order intact. Applying the stored plan still reorders or reparents the hidden pane, even though it has disappeared from the keyboard arrangement. In the transfer case the prospective policy list also omits the hidden arrival, so acceptance did not evaluate the pane being moved.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: source visibility never revalidated at commit
- confidence: sure

## Config reconciliation revives removed inner settings when a sibling setting changes
- where: src/reconcile.ts:126 (configPatch)
- scenario: A desktop wrapper declares inner grid options { cols: 4, gap: 8 }. The host resets the live inner bag with updateContainerConfig({ inner: undefined }), then changes only the declared gap to 12. Reconciliation writes both cols: 4 and gap: 12, reviving the removed column constraint. A declaration diff should write only the changed gap.
- evidence: read
- severity: low
- fix: src/reconcile.ts
- size: function
- cause: nested diff depends on a live record being present
- confidence: sure

## Split previews accept insertion fields that the split path discards
- where: src/layout-types.ts:343 (LayoutPreview)
- scenario: A custom host builds a LayoutPreview with split and a cell or insertIndex, for example by spreading an existing insert preview when the pointer moves onto a split edge. Both requests typecheck together. The split preview uses the target pane's slot and ignores the cell and insertion index. Separate variants could flag the stale fields when the host constructs the request.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: mutually exclusive preview modes share optional fields
- confidence: sure

## A sibling reorder still commits after its destination pane is hidden
- where: src/move.ts:179 (applyMove)
- scenario: In a row ordered [A, B, C], preview moving A right onto B. Hide B before confirmation. B remains the same unpinned occupant at index 1, so applying the plan moves A to index 1 even though the destination disappeared. An equivalent deferred transfer to another container is refused when its destination is hidden.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: line
- cause: reorder validation checks index and pin but omits destination visibility
- confidence: sure

## Hint reconciliation cannot express removal of one declared hint
- where: src/reconcile.ts:81 (reconcileHints)
- scenario: A binding reconciles a preferredSize while an inspector is open, then wants to clear only that hint and keep a workspace seam's stored size. Passing an empty bag keeps preferredSize. Passing { preferredSize: undefined } is rejected under the repository's exactOptionalPropertyTypes even though the Store merge-patch supports that operation.
- evidence: read
- severity: low
- fix: src/reconcile.ts, src/react/presets/props.ts
- size: design
- cause: reconcile input uses stored hint shape instead of hint patch shape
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
<!-- done: 8 findings, files read: 12 -->
