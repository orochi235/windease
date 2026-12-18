## Keyboard reveal leaves a live focus request for an entirely hidden subtree
- where: src/react/RevealHandle.tsx:201 (revealAndFocus)
- scenario: Hide a workspace root whose only focus-capable descendants are themselves hidden, then reveal the root with Enter. The visible root is focused as a fallback, but the descendant search can never find a target in the current layout, while hasFocusCapability still counts the hidden descendants. Document and shadow listeners, a mutation observer, and a store subscription remain installed until unrelated input or another cancellation condition. Showing a descendant programmatically later can also make this old request move focus.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: retry lifetime is gated by capability rather than a pending eligible target
- confidence: sure

## Scrolling a workspace does not bring seams beyond its initial viewport into use
- where: src/react/Workspace.tsx:318 (measure)
- scenario: Put two fixed-width workspace roots in a horizontal overflow:auto row so their seam falls beyond the workspace's initial clientWidth. Scroll until that seam should be visible. Root measurements are correctly retained in scroll-content coordinates, but both root clips still start with the original unscrolled content box, so arrangeWorkspace continues to discard the seam.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clip window omits the workspace scroll offset
- confidence: sure

## A reveal drag can finish on release of the wrong mouse button
- where: src/react/RevealHandle.tsx:396 (RevealHandle)
- scenario: Press the reveal handle with the primary mouse button, hold the secondary button too, then release the primary while still holding the secondary. Pointer Events keep that pointer active until the final button is released. The window handler continues accumulating motion with only the secondary button held and commits on its pointerup, so the pane can open even when the primary drag never reached the threshold.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pointer tracking checks the pointer ID but ignores the mouse button state
- confidence: sure

## A held default click control can dispatch to a replacement strategy
- where: src/react/affordances.tsx:593 (ClickAffordance)
- scenario: Press a pager's page-2 button, change its mounted container to a different registered page strategy while holding the pointer, then release over the same button. Both strategies emit the same page-button ID and React keeps the keyed button. Its childless click bypasses the press checks and dispatches to the new strategy. Even with a child, the checks only cover the store, parent ID and child lifecycle, so a change of strategy can reinterpret the press.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the click press has no parent lifecycle or strategy identity
- confidence: sure

## A held custom handle can resize a replacement pane
- where: src/react/affordances.tsx:297 (AffordanceLayer)
- scenario: Start a custom seam drag whose window or pointer-capture handler holds the renderer's dispatch callback. In one store transaction, remove and recreate an affected pane under the same ID, with the same seam still present. The custom key only identifies the store, parent, strategy ID and affordance ID, so the old callback stays live and dispatches to the replacement pane. The built-in resize path compares the participants' lifecycle identities and cancels this sequence.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: custom binding identity omits resize participants
- confidence: sure

## A pending pane focus can steal focus from a toolbar in the same shadow root
- where: src/react/focus/FocusProvider.tsx:263 (FocusProvider)
- scenario: Mount a FocusProvider and a sibling toolbar inside an open shadow root. While toolbar button A is focused, explicitly select a store pane whose wrapper has yet to mount. Move focus programmatically from toolbar button A to toolbar button B, then mount the pane. That focus transition reaches neither the provider element nor the document because both endpoints retarget to the same shadow host. The queued pane request survives and moves the caret away from button B.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: external focus cancellation listens at the document but skips the provider's own shadow scope
- confidence: sure

## A hidden duplicate flow renderer can override visible keyboard reorder policy
- where: src/react/focus/useGeometrySource.ts:103 (createRegistry)
- scenario: Keep two renderings of a store's flow zone mounted, such as desktop and mobile versions, and hide one with CSS. Mount the visible copy with preserveStoreOrder and the later hidden copy with a custom sort. Both register their flags for the same node. Shift+Arrow in the visible copy is refused because the registry returns the hidden copy's flag. Reversing the flags lets the gesture write an order the visible copy does not honor.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/focus/FocusProvider.tsx
- size: design
- cause: last writer wins regardless of which renderer receives the gesture
- confidence: sure

## Native modal panes are excluded when the dialog's ancestor has inert set
- where: src/react/focus/domFocusAdapter.ts:113 (isVisibleFocusTarget)
- scenario: Open a dialog via showModal inside a shell marked inert while the modal is open. The modal escapes inherited inertness and the browser can focus its contents, but the visibility walk rejects its pane wrappers at the shell. F6 and directional navigation therefore cannot select another pane in the modal.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ancestor inertness is applied across the native modal boundary
- confidence: sure

## A flow container inside a shadow tree misses changes to its slot assignments
- where: src/react/focus/useFlowGeometry.ts:183 (useFlowGeometry)
- scenario: Render a flow container inside a web component's open shadow root, with a slot projecting pane wrappers from the host's light DOM. The initial pass measures the assigned panes. Change a pane's slot assignment in the light DOM while keeping the container and panes the same size. The mutation is outside the observed subtree and the containing shadow root never receives a slotchange listener, because discovery only records shadow roots attached below the flow container. The published geometry keeps the old set until a separate refresh happens.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: observation misses the shadow root of a traversed slot
- confidence: sure

## Workspace seam hit areas ignore intermediate clip paths
- where: src/react/Workspace.tsx:333 (measure)
- scenario: Place workspace roots inside a frame with clip-path: inset(0 0 70% 0) and position the seam between them. The frame masks the lower part of both roots, but the workspace draws the handle as a sibling outside that frame. Measurement clips only against overflow and paint containment, so the invisible portion of the divider still catches pointer presses in the clipped region.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: workspace seam clipping omits clip-path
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

<!-- done: 10 findings, files read: 9 -->
