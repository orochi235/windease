## An equality callback can commit a snapshot inside a newly opened history transaction
- where: src/history.ts:148 (HistoryController.commit)
- scenario: An equality callback starts a history transaction when it sees snapshot B and returns false. With A already recorded, push(B) immediately inserts B because the callback changed neither the stack nor the cursor nor the commit revision. endTransaction(C) inserts C as well, so undo lands on B even though B was committed while the transaction was open.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reentrancy check omits transaction state
- confidence: sure

## Async gesture commits typecheck and can mutate after cancellation
- where: src/gesture.ts:19 (GestureOptions)
- scenario: A host passes an async commit that awaits a save before applying the armed target. TypeScript accepts it as a void callback. release invokes the callback, rejects its promise return synchronously, and ends as a cancellation. The async continuation can still apply the target after onEnd and outside the undo bracket. An async undo.transact is similarly accepted by the options type.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback types admit promise returns
- confidence: sure

## Window release watcher can miss a release after pointer capture is lost
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host uses watchRelease with its default options to finish a drag. Capture is lost when the source element unmounts and the user releases over a widget whose pointerup handler stops propagation. The event never bubbles to the window, leaving the gesture and its release listeners installed. A capture-phase watcher sees the release before the widget handles it.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: release safety net defaults to bubble phase
- confidence: sure

## An auto-unsplit survivor previews with placement keys that the commit clears
- where: src/layout-node-adapter.ts:253 (projectDropChildren)
- scenario: A desktop contains an auto-unsplit strip group and the group's surviving child has placement minimized: true from a previous desktop placement. Drag its sibling out to the desktop. The adapter previews the survivor in the group's slot with minimized still set, so desktop draws it shaded or as an icon. unsplitNode clears every survivor placement key absent from the old group's placement, so the survivor opens at full size after drop.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: departure projection merges placement instead of replacing it
- confidence: sure

## An auto-unsplit survivor loses its measured content size in the preview
- where: src/layout-node-adapter.ts:290 (projectDropChildren)
- scenario: A content-sized pane stays behind in an auto-unsplit group when its sibling is dragged into the outer strip. The inner host has measured the survivor and the outer host has only measured its direct children. The synthetic survivor already names the outer strip as parent, so measuredPreviewSize skips the old host and layout uses a fallback extent despite an available measurement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: projected parent replaces the measurement source parent
- confidence: sure

## Stack insertion preview misses the fallback for an implicitly active group
- where: src/layout-node-adapter.ts:493 (runStrategyForContainer)
- scenario: A stack with fallback: 'next' and no activeId contains a visible auto-pruning group followed by tab B. Drag the group's sole child to insert before the group. The preview removes the pruned group and displays the arrival as the first child. The commit treats the group as implicitly active, finds B after it in the pre-prune order and selects B.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fallback projection only considers an explicit activeId
- confidence: sure

## Split preview sizes the target slot without its available content measurement
- where: src/layout-node-adapter.ts:280 (projectDropChildren)
- scenario: Split onto a strip pane with hints.sizing.w set to 'content' and a known natural width, with no fixed placement size. The adapter copies the sizing hint onto the surrogate wrapper but omits the natural width when laying out its outer slot. The parent strip uses its fallback width, so the preview can resize the target and its neighbors even though the host has a measurement for the slot being replaced.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: split surrogate drops outer-slot natural size
- confidence: sure

## A split preview keeps the old floating size on a pane that will dock
- where: src/layout-node-adapter.ts:580 (runStrategyForContainer)
- scenario: Tear a pane with preferred width 120 into a floating parent at width 320, then drag it onto a pane in a strip to split horizontally with no source wrapper. The split preview uses the floated preferred width of 320 for its inner pane. splitInto calls prepareFloatWrap and restores the original preferred width of 120 when the pane moves into the new strip. In a wide slot where both requested widths fit, the preview puts the seam at a different position from the committed split.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/container-host/compute.ts
- size: function
- cause: ordinary split preview skips docking's hint restoration
- confidence: sure

## Split preview asks the collapse policy about the outer parent
- where: src/layout-node-adapter.ts:584 (runStrategyForContainer)
- scenario: A collapse policy reduces an empty tool group to 24px only when it is directly under the workspace root. Drag that group from elsewhere to split a root child. The preview tells the policy the tool group's prospective parent is the root, so it allocates 24px inside the split. After the drop the group's direct parent is the new strip wrapper, so the collapse policy leaves it open.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/structuralDrop.ts
- size: design
- cause: inner preview uses the outer slot's parent identity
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

<!-- done: 9 findings, files read: 13 -->
