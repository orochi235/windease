## Keyboard reveal overwrites focus selected by a show listener
- where: src/react/RevealHandle.tsx:74 (revealAndFocus)
- scenario: Press Enter on a hidden pane's reveal and have a store listener focus a different pane when the reveal commits. The immediate path calls focusRevealed without checking that selection. The deferred path takes its selected baseline after the listener's focus change. In either case the reveal can supersede the listener's explicit selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus ownership captured after showing the pane
- confidence: sure

## A custom affordance can dispatch through an obsolete sticky offset
- where: src/react/affordances.tsx:334 (AffordanceLayer)
- scenario: A function-form renderer passes dispatch to a handle that installs window drag listeners when pressed. Scroll a sticky grid seam during the drag, then move the pointer. The captured callback is still enabled because the handle is mounted, but subtracts the scroll offset from the press render rather than the current offset, so the strategy receives the wrong track point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callback closes over render-time coordinate offset
- confidence: likely

## Removing a custom affordance layer can leave its host in the active resize state
- where: src/react/affordances.tsx:173 (CustomAffordance)
- scenario: Start a custom Workspace resize and call onActive(true), then replace the Workspace store while keeping the Workspace component mounted. The owner key replaces the entire layer, and its cleanup disables the custom renderer's callbacks. The old active map disappears before its layout reconciler can report a release, so the surviving Workspace keeps data-workspace-dragging and its resize context active.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: active state lives beyond the keyed layer that owns it
- confidence: sure

## Workspace seams stay stale when a shadow-tree frame scrolls
- where: src/react/Workspace.tsx:544 (Workspace)
- scenario: Use the open-shadow portal pattern exercised in Workspace.test.tsx to render a WorkspaceRoot, with a scrollable frame inside the shadow root. Scrolling that frame moves the pane without resizing it. The scroll event stops at the shadow boundary, so the workspace wrapper's capture listener never remeasures the seam or its hit clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation only on the outer workspace element
- confidence: sure

## Workspace can miss size changes in a frame across a shadow boundary
- where: src/react/Workspace.tsx:555 (Workspace)
- scenario: Put an open-shadow WorkspaceRoot inside a light-DOM overflow frame whose size changes independently, with the root itself fixed-size. Measurement follows composed ancestry and clips against that frame, but the ResizeObserver stops at the shadow root. A CSS-driven resize of the outer frame can leave the seam's visible and clickable bounds stale.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize observation walks light-DOM parents
- confidence: sure

## Flow geometry can overwrite the measurements owned by another rendering of the root
- where: src/react/focus/useFlowGeometry.ts:78 (useFlowGeometry)
- scenario: Render two copies of the same store root at different screen positions, as in Container.root-origin.test.tsx, with a flow container in each copy. The placed-geometry binding elects one root owner, but a flow measurement from the other rendering still overwrites its children's entries. A resize or scroll of the other copy can leave directional navigation using children from one copy and the origin from the other.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: flow publication ignores root ownership
- confidence: sure

## Removing inert from a flow pane can leave it out of the tab ring
- where: src/react/focus/useFlowGeometry.ts:129 (useFlowGeometry)
- scenario: Mount an inert flow pane, then remove inert imperatively without resizing it. Its initial measurement is rejected by isVisibleFocusTarget. FocusProvider observes the inert change but only recomputes against the existing geometry, and the flow observer ignores inert. The now-visible pane still has no geometry and cannot become the tab entry until an unrelated measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutation filter omits an attribute used by measurement
- confidence: sure

## Releasing a reveal drag can show a replacement that took the hidden pane's ID
- where: src/react/RevealHandle.tsx:313 (RevealHandle)
- scenario: Arm a reveal drag, then have the host replace the hidden pane with a new hidden node of the same ID in one store transaction. The same affordance stays mounted with the same kind, pane ID and direction. Releasing the old drag shows the replacement, even though no gesture began on that node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer press records the pane ID without its lifecycle identity
- confidence: sure

## A shadow-root focus binding can miss focus on its slotted content
- where: src/react/focus/domFocusAdapter.ts:115 (activeElementFor)
- scenario: Mount a FocusProvider inside an open shadow root and render a pane's editable content through a slot. When a light-DOM input assigned to that slot has focus, the document reports the input as active, while the shadow root's activeElement is null because the input belongs to the document tree. The adapter reads only the shadow root and can replace the input caret with wrapper focus when presenting the pane's current selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active element lookup stops at the containing shadow root
- confidence: likely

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

<!-- done: 9 findings, files read: 9 -->
