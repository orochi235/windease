## Keyup stops tracking a controlled keyboard move before its owner can answer
- where: src/react/AffordanceHandle.tsx:315 (AffordanceHandle.reportResize)
- scenario: A desktop window's onPlacementChange queues the new x in a debounced state update and rounds it to a 10px grid. Press and release Right with the default 8px step before that update arrives. The move log is merged into the resize report, so keyup releases the pending handoff even though the move announcement still needs it. When the window moves 10px, dragMoveStands cannot match the drawn position to either the 8px proposal or a recorded answer, and the live region stays silent. It should announce the position the owner accepted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move and resize reports share handoff ownership
- confidence: sure

## Overlapping resize keys postpone the report for a released key
- where: src/react/AffordanceHandle.tsx:997 (AffordanceHandle.onKeyUp)
- scenario: Hold Right on a strip separator, tap and release Left while Right is still held, then continue holding Right. No seam.resized reaches the host for the completed Left gesture because Right remains in stepKeys. The eventual Right release combines both keys into one report, although docs/concepts.md says each resize key is reported as it comes up.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one report and release barrier for all keys
- confidence: sure

## Controlled resize reports can name a pane whose size never changed
- where: src/react/AffordanceHandle.tsx:315 (AffordanceHandle.reportResize)
- scenario: Give a strip panel a controlled placement and have onPlacementChange reject a gutter resize while an editor is dirty by keeping the current placement. At keyup or pointerup, the drag log marks the proposed size as resized and reportResize emits seam.resized for the panel even though its size in store.truth is still the original. A handler following the event's guidance to save the final sizes also reads the old size when the owner accepts asynchronously. The report needs to describe the resize that actually took effect.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/drag-log.ts
- size: design
- cause: unconfirmed placement proposals count as completed resizes
- confidence: sure

## Attaching an open shadow root after mount leaves sibling order stale
- where: src/react/ParentContext.tsx:333 (useChildRegistry.bind)
- scenario: Mount two flow panels inside light-DOM wrappers marked slot="a" and slot="b". After the registry has bound, let the wrapper component attach an open shadow root in a local event and append slot b followed by slot a. The browser now draws B before A. The registry only observed the existing light tree, and slotchange in the new shadow root never reaches its listeners. With no light-tree mutation or changed child report, the registry keeps A before B and the store's sibling order stays stale.
- evidence: read
- severity: low
- fix:
- size: design
- cause: observers only discover shadow roots that already exist during registry refresh
- confidence: sure

## A workspace can register the wrong store's root under a shared ID
- where: src/react/ParentContext.tsx:134 (DetachedScope)
- scenario: An outer store's workspace displays its "sidebar" root and also contains a separate Provider for a second document with its own "sidebar". If the inner document renders a WorkspaceRoot before mounting its own Workspace, it inherits the outer workspace's registration and layout contexts. It can replace the outer root's measured element and receive the outer sidebar's sizes, zoom or hidden state. A seam in the outer workspace can now act on the outer record using measurements from the inner document. The inner WorkspaceRoot should require a Workspace from its own store.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: workspace registration and layout cross the store boundary
- confidence: sure

## Escape cancels a pointer resize and also dismisses its modal
- where: src/react/AffordanceHandle.tsx:764 (AffordanceHandle.onPointerDown)
- scenario: Drag a separator inside a native modal dialog, then press Escape to cancel the resize. The pointer session's capturing Escape listener ends the drag and restores its sizes without preventing the default action. By the time the key reaches the separator, the drag and its armed state are already gone, so the separator leaves Escape alone and the browser can close the dialog. An Escape that cancels the active resize should leave the dialog open.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: function
- cause: pointer cancellation leaves the Escape default action active
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
