## Replacing the workspace store can leave the new workspace marked as dragging
- where: src/react/Workspace.tsx:613 (Workspace)
- scenario: A custom seam calls onActive(true) and onArm(victim) during a press, then the enclosing Provider switches stores. The keyed AffordanceLayer unmounts and the old renderer's cleanup callbacks are disabled by CustomAffordance, but Workspace retains dragging and armedId. The new layer starts with empty maps, so it cannot clear those values. The workspace keeps data-workspace-dragging and suspends nested resize settling, and a root with the same ID can look armed without a gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture state outlives its keyed owner
- confidence: sure

## Removing inert can leave a flow pane missing from the tab ring
- where: src/react/focus/useFlowGeometry.ts:129 (useFlowGeometry)
- scenario: A widget sets inert on its only flow pane before geometry is measured and later clears the attribute directly. The first measurement omits the pane. Clearing inert leaves its box dimensions unchanged and the flow observer ignores the attribute. FocusProvider observes inert but recomputes its entry against the still-empty geometry, so the pane keeps tabindex -1 until an unrelated measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: measurement observer misses an attribute used by its visibility predicate
- confidence: sure

## A focus provider inside a shadow root loses track of focused slotted content
- where: src/react/focus/domFocusAdapter.ts:114 (activeElementFor)
- scenario: Put the provider inside an open shadow root with a slot under a pane and focus a text field assigned to the slot from the light DOM. The focus event belongs to the pane in composed ancestry, but the shadow root's activeElement is null because the focused field belongs to the document. On an unrelated store publication FocusProvider still owns the caret and calls present. The adapter treats the field as absent and moves focus back to the pane wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active-element lookup stops at the provider's tree boundary
- confidence: likely

## A boxless pane can hold the roving tab stop
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Give a placed pane wrapper display: contents while leaving its children visible, for example through a preset's style prop. Its strategy still publishes its placement. The visibility predicate accepts the wrapper and FocusProvider can assign the entry stop to it or navigate to it. The browser cannot focus the boxless wrapper, leaving the tab stop or navigation target unusable even with a focusable sibling available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility predicate accepts wrappers without a focusable box
- confidence: sure

## Fixed placement frames can acquire scroll offsets they never receive
- where: src/react/focus/placement-scroll.ts:4 (placementScroll)
- scenario: Render a placed pane's absolute slot inside a viewport-fixed frame inside an overflowing shell, with the frame itself outside the shell's scroll translation. When the shell scrolls, the slot's offsetParent is the fixed frame. The shell contains that frame, so placementScroll includes the shell scroll even though the frame and slot stay fixed on screen. Published navigation geometry shifts the pane away from its actual location.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll ancestry check ignores fixed ancestors of the slot
- confidence: likely

## A pending keyboard reveal can steal focus within an open shadow root
- where: src/react/RevealHandle.tsx:162 (revealAndFocus)
- scenario: Activate a reveal in an open shadow root with a throttled store, then Tab to an ordinary control in the same shadow root before the pane publishes. A focus transition between elements under the same shadow host is suppressed at the document boundary by retargeting, and the ordinary control leaves the store's focused ID as it was. The document-only cancellation listener misses the move, so publication can send focus back into the revealed pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus cancellation observed only outside the shadow tree
- confidence: likely

## Workspace seams go stale when a nested shadow scroller moves the roots
- where: src/react/Workspace.tsx:544 (Workspace)
- scenario: Portal two WorkspaceRoots into an overflow frame in an open shadow root inside the workspace. Scroll the frame while both roots retain their size. The composed-ancestor measurement can find the frame, but its element scroll event does not cross the shadow boundary to the workspace listener, and the ResizeObserver receives no root size change. The seam keeps its old position and clip until another measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation does not cover the measured composed ancestry
- confidence: sure

## A custom sticky seam keeps using its old track offset after a scroll
- where: src/react/affordances.tsx:334 (AffordanceLayer)
- scenario: Implement the documented custom renderer pattern that binds pointer callbacks on press. Send payload.point for a quantized sticky grid or strip seam, then scroll while the press remains held. The callback retains dispatchAtTrack from the press render, which subtracts the original sticky displacement on subsequent moves. The strategy sees a point on the wrong track even though the custom handler supplied the pointer in current container coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky coordinate conversion captured by the gesture callback
- confidence: sure

## Flow measurements can publish children from a different instance than the root origin
- where: src/react/focus/useFlowGeometry.ts:79 (useFlowGeometry)
- scenario: Render the same flow root in two containers under one GeometryProvider, as the root-origin tests support for placed containers. With the second instance owning the root origin, scroll or resize the first instance alone. Its measurement overwrites the shared child rects while the owned root origin stays with the second instance. Spatial navigation now compares child positions from the first instance against the rest of the second instance's layout.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: flow publication skips rendered-root ownership
- confidence: sure

## Unmounting a second flow renderer erases the surviving renderer's reorder policy
- where: src/react/focus/useGeometrySource.ts:89 (createRegistry)
- scenario: Mount two renderers of the same flow container, both with children whose order comes from JSX. Both register false for sibling reordering. Unmount the last renderer to register while the first remains mounted. Its cleanup deletes the entry, and allowsSiblingReorder defaults to true. Shift+Arrow can now reorder the store's child IDs even though the surviving renderer still draws its JSX order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registration replacement discards the surviving binding
- confidence: sure

## Hiding a suspended reveal subtree leaves its native pointer binding active
- where: src/react/RevealHandle.tsx:299 (RevealHandle)
- scenario: A visible Suspense subtree containing a reveal handle suspends during a held press. React cleans up layout effects, so useGesture cancels and clears travel, but RevealHandle removes its window listeners and reports inactive only in passive unmount cleanup. The subtree is hidden and retained, so the owner can remain marked as dragging and the old pointer binding remains installed until another pointer event or a full unmount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer teardown is tied to passive unmount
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

<!-- done: 11 findings, files read: 9 -->
