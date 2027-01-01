## A handle can start dragging a pane from a different store
- where: src/react/dnd/useDragHandle.ts:108 (useDragHandle)
- scenario: Mount a reusable editor with its own Store Provider inside another editor's DragProvider. Both stores contain visible panes with the same local ID. The handle checks the inner pane's visibility and locks, then starts the outer controller with that ID. A drag of the inner pane can move the outer pane instead. The grip and controller should refer to the same store.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragContext.ts, src/react/dnd/DragProvider.tsx
- size: design
- cause: independently resolved store and drag contexts
- confidence: sure

## A throttled store can enable a grip for mouse input before touch input
- where: src/react/dnd/useDragHandle.ts:138 (useDragHandle)
- scenario: Keep a custom grip mounted while its pane is hidden and show the pane with a throttle policy that delays publication. During the delay a mouse press can start dragging the now-visible truth record, while a touch press on the same element is refused before the truth check. The pane's eligibility should agree for both inputs when the same grip is mounted and its touch policy allows dragging.
- evidence: read
- severity: low
- fix: src/react/dnd/DragHandle.tsx
- size: design
- cause: published availability gates only touch input
- confidence: sure

## Native selection drags can take over a pending handle press
- where: src/react/dnd/pointerDrag.ts:356 (trackPress)
- scenario: Select text spanning a title bar and neighboring text, with the selection beginning in the neighbor. Press the selected portion inside the title-bar grip. If WebKit dispatches the native selection drag on the element where the selection began, the pressed element and drag source are siblings. The source check leaves that drag uncanceled, so it can take over the pointer stream before the intended drag starts or ends.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection drag filtering assumes related element ancestry
- confidence: likely

## A delayed drag click can be mistaken for a later tap
- where: src/react/dnd/pointerDrag.ts:239 (swallowNextClick)
- scenario: On the fallback path for unlabeled touch clicks when touchend cannot be canceled, release a drag and quickly tap at the same spot. If the drag's delayed click arrives after the new tap's pointerup but before its click, the guard consumes the new tap's record and lets the drag click through. It then swallows the intentional tap's click. The guard assumes that once the new tap releases, its click comes first.
- evidence: read
- severity: low
- fix:
- size: design
- cause: click matching assumes later taps deliver their clicks first
- confidence: likely

## The fallback ghost cannot render inside a fullscreen replaced element
- where: src/react/dnd/overlayMount.ts:180 (useOverlayMount)
- scenario: During a drag on a browser that supports DOM fullscreen but lacks showPopover, put an image or video element itself into fullscreen. The fallback appends the ghost host directly to that replaced element, whose DOM children are not rendered. The ghost disappears while that fullscreen surface is active.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback assumes the fullscreen element renders descendants
- confidence: sure

## A child layout effect cannot start a drag when its provider is revealed again
- where: src/react/dnd/DragProvider.tsx:107 (DragProvider)
- scenario: An already-mounted Suspense subtree containing the DragProvider is hidden and later revealed with the same store and registry. Hiding retires the controller and the provider reuses that controller on reveal. When a child calls the documented imperative `tryBegin` from its layout effect on reveal, React runs the child's effect before the provider's effect revives the controller. The call returns false for an otherwise movable pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controller revival follows descendant layout effects
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 9 -->
