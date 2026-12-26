## Reordering memoized portal panes leaves the store in the old order
- where: src/react/ParentContext.tsx:167 (useChildRegistry.compareOrder)
- scenario: Put two memoized Panels with stable props in keyed wrappers in one portal outside their Zone. Reverse the wrappers from the portal owner's local state, as in the sibling-order portal example. React moves the existing DOM wrappers, but neither Panel renders or reports. The registry only watches the Zone and its internal shadow roots, and it only reorders outside panes that report. The store retains the old childOrder even though the portal's declared order reversed.
- evidence: read
- severity: medium
- fix: src/react/sibling-order.test.tsx
- size: design
- cause: portal order depends on child effects
- confidence: sure

## Releasing an unrelated key reports a resize while the resize key is still held
- where: src/react/AffordanceHandle.tsx:859 (AffordanceHandle.onKeyUp)
- scenario: Focus a separator, hold ArrowRight through repeated steps, and release Shift while ArrowRight is still down. Shift's keyup emits seam.resized for the steps so far. The next auto-repeat starts a fresh report and releasing ArrowRight emits again. The held arrow gesture should report once when its key is released, or when the handle blurs.
- evidence: read
- severity: low
- fix: src/react/seam-resized.test.tsx
- size: function
- cause: keyup ignores the key that produced the report
- confidence: sure

## Releasing an armed hide overwrites a newer size set by the app
- where: src/react/AffordanceHandle.tsx:388 (AffordanceHandle gesture commit)
- scenario: Drag a strip seam with overshoot set to hide until its victim reaches an 80px minimum and arms. While the pointer is still down, have the app set that pane's stored width to 70px. Its drawn width remains 80px, so the same victim still qualifies for hide. Release and show the pane again. The handle passes the press-time capture and the set of touched panes to commitBury, which restores the old width over the app's 70px preference. The hide should preserve writes made by the app after the drag's last write to that field, as pointer cancellation already does.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts, src/react/seam-bury.test.tsx
- size: function
- cause: hide restore tracks written IDs without comparing last written values
- confidence: sure

## Starting a pointer resize can strand window listeners if a resize listener unmounts the handle
- where: src/react/AffordanceHandle.tsx:680 (AffordanceHandle.onPointerDown)
- scenario: Resize a focused separator with an arrow key and keep the key down, leaving its report pending. Press the same separator with the mouse. A seam.resized listener synchronously removes the container with React flushSync. The new pointer session has already attached window listeners, while pointer.current is still null, so unmount cleanup cannot end it. The old handler then records a press on the detached handle and can signal active after teardown. The session should be ended during that unmount.
- evidence: read
- severity: low
- fix: src/react/seam-resized.test.tsx
- size: function
- cause: installs pointer listeners before a reentrant report and records the session afterward
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
