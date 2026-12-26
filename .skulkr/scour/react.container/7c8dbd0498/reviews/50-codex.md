## Reordering memoized portal children leaves the container in the old order
- where: src/react/ParentContext.tsx:141 (useChildRegistry)
- scenario: Take the flow Zone and external portal from the sibling-order test, and render each Panel through memo with stable props. Reverse the keyed sections from A,B to B,A in portal-local state. React moves the sections in the portal target and skips the Panels, so there are no child reports. The observer only watches the Zone and its internal shadow roots, so the store keeps A,B even though the portal now declares B,A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: external portal ordering relies entirely on child effects
- confidence: sure

## Closed shadow slots leave sibling order in light DOM order
- where: src/react/ParentContext.tsx:106 (compareComposedOrder)
- scenario: Use the sibling-order test's slotted Zone with a custom element whose shadow root is closed. Put A and B in named slots and render B's slot first. A light DOM element's assignedSlot is null when its slot is in a closed root, so the comparator uses the light DOM order A,B. Moving the slots inside the closed root also escapes the registry's observer. The store should follow the visible order B,A.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: composed-order detection relies on open shadow root APIs
- confidence: sure

## A nested store's drag handle can move a pane in the outer store
- where: src/react/Provider.tsx:17 (StoreScope)
- scenario: Render a nested Provider with a different store inside an outer DragProvider. Both stores have a movable child named editor. Drag the inner editor's DragHandle onto an outer target. The grip verifies the inner editor against useStore, but the inherited controller resolves editor and applies the drop in the outer store. The outer editor moves even though the user grabbed the inner editor.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx, src/react/dnd/useDragHandle.ts, src/react/dnd/useDropTarget.ts
- size: design
- cause: store boundary leaves the enclosing drag controller available
- confidence: sure

## Pressing the gutter can leave a pointer session attached after it unmounts
- where: src/react/AffordanceHandle.tsx:680 (AffordanceHandle.onPointerDown)
- scenario: Resize with an arrow, and click the handle before releasing the arrow. The press installs window listeners and then emits the pending seam.resized. If the listener synchronously closes the layout with flushSync, unmount cleanup finds no pointer in the ref and cannot detach the new session. The old handler then records the press against the detached element and keeps following the pointer until a window termination event. Teardown should close the session immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer session acquired before reentrant reporting with no registered cleanup
- confidence: sure

## A resize that unmounts its handle during the store event can go unreported
- where: src/react/AffordanceHandle.tsx:345 (AffordanceHandle.dispatch)
- scenario: Drag a strip seam while a node.placementChanged listener synchronously switches off the affordance overlay with flushSync. The placement commits and the listener unmounts the handle before ContainerHost dispatch returns and merges its step log. Cleanup consumes the empty report. The widths stay changed but no seam.resized arrives for that step.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: gesture cleanup can publish before the committed step is logged
- confidence: sure

## Releasing an armed hide can overwrite a newer pane size
- where: src/react/AffordanceHandle.tsx:391 (AffordanceHandle)
- scenario: In a neighbor strip with overshoot set to hide, push a pane to its minimum until armed. While still holding the pointer, change that pane's stored width from the minimum to a smaller width through a host control. The drawn width stays clamped at the minimum and the seam, victim and bound stay the same. Release without moving the pointer. The keyboard path checks for independently changed sizes, but this pointer release restores the width from pointerdown and discards the host's later write. The newer declared width should survive the hide or invalidate the arm.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: pointer hide restoration uses the initial capture without checking last written sizes
- confidence: likely

## Releasing an unrelated key splits a held arrow resize into multiple reports
- where: src/react/AffordanceHandle.tsx:859 (AffordanceHandle)
- scenario: Hold Right Arrow on a strip seam so it repeats, then tap Shift before letting go of Right Arrow. Shift's keyup publishes the pending resize while Right Arrow is still down. The next repeat starts another report and the Right Arrow release emits it again. The held arrow gesture should report once when the resize key is released, or when the handle loses focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyup flushes without checking the active resize key
- confidence: sure

## Files read
src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
