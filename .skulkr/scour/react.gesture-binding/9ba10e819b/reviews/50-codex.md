## Pending keyboard reveal survives replacement of its store binding
- where: src/react/RevealHandle.tsx:201 (revealAndFocus)
- scenario: A host shows a buried pane with Enter, but its focusable chrome is delayed. The host then replaces the Provider's store while keeping the same focus-root element. The retry still has the old store, sees the old node as visible, and can match a wrapper with the same ID from the new store. It then changes selection in the retired store. If there is no matching wrapper and no further interaction, the retired store subscription and document listeners stay installed.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx
- size: function
- cause: DOM readiness retry carries no store binding identity
- confidence: sure

## Keyboard reveal can miss a pane made visible by slot assignment
- where: src/react/RevealHandle.tsx:131 (revealAndFocus)
- scenario: After Enter reveals a pane, its open-shadow host already contains the pane's light-DOM wrapper but has not yet assigned it to a slot. The first retry rejects the undistributed wrapper. A host then assigns it by changing its slot attribute or renaming the destination slot. No observed attribute or child-list mutation fires, and the retry has no slotchange listener, so the pane appears without receiving the requested keyboard focus.
- evidence: read
- severity: low
- fix: src/react/RevealHandle.tsx
- size: function
- cause: presentation retry omits slot assignment changes
- confidence: sure

## A fixed frame can expose workspace roots whose seam is clipped away
- where: src/react/Workspace.tsx:336 (measure)
- scenario: Place two neighboring WorkspaceRoots inside a viewport-fixed host frame nested under a small overflow-hidden frame in the workspace. The fixed frame and both roots remain visible outside that overflow box. The clipping loop only looks for fixed positioning on the root itself, so the small frame still clips the seam and can erase it entirely.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: clipping traversal ignores intervening fixed containing blocks
- confidence: likely

## A focus event can override a store listener's selection twice in an open shadow tree
- where: src/react/focus/FocusProvider.tsx:214 (FocusProvider onIn)
- scenario: A pane inside an observed open shadow root receives browser focus. A one-shot node.transitioned listener redirects that focus selection to a second pane. The same composed focusin bubbles to the provider's outer listener after being handled at the shadow root. With the first pane no longer selected, the second invocation selects it again and undoes the listener's committed choice.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: one composed event is processed by multiple registered scopes
- confidence: sure

## A directly sticky placement slot contributes scroll without its sticky correction
- where: src/react/focus/placement-scroll.ts:17 (placementScroll)
- scenario: A host renders a strategy placement slot with position sticky and top zero inside an intervening scroller. Once the slot sticks, placementScroll still subtracts the scroller's displacement from its strategy origin. The slot is excluded from the sticky check, so usePublishGeometry never takes its live position on that axis and directional focus scores it at its scrolled-away location.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: sticky scan starts at the slot's parent
- confidence: likely

## Reprojected flow containers keep listening to their old scroll ancestors
- where: src/react/focus/useFlowGeometry.ts:169 (useFlowGeometry)
- scenario: A web component projects the same flow Container into either of two named slots under different scroll frames by changing the container's slot attribute. Its element and React binding stay mounted. The old ancestor list stays installed, so scrolling the new frame can leave the registry's flow rectangles stale until another measurement trigger.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: composed ancestry is captured once per element binding
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 6 findings, files read: 9 -->
