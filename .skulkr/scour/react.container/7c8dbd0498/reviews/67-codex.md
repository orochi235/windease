## An endpoint key that changes nothing drops the preceding controlled resize report
- where: src/react/AffordanceHandle.tsx:434 (AffordanceHandle.dispatch)
- scenario: Start with a bounded strip separator at its maximum. A controlled pane accepts an ArrowLeft proposal asynchronously, so the user releases the key before its owner stores the new width. The user presses End while the separator is still at its maximum. Dispatch releases the preceding report's handoff before the host sees that the endpoint delta is zero. When the owner stores the ArrowLeft width, no seam.resized event reports it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pending answers are discarded before a replacement write exists
- confidence: sure

## A shadow root attached after binding can leave child order stale
- where: src/react/ParentContext.tsx:336 (useChildRegistry.updateRoots)
- scenario: A defined web component wraps two flow panels with different named slots and attaches its open shadow root after asynchronous initialization, after the zone has bound its registry. The component fills the new root with the two slots in reverse order, without changing its light children. The panels draw in slot order, but the store retains the light DOM order until an unrelated observed mutation or child report. The observer cannot see attachment or mutations inside a root it has never found, and the upgrade watcher skips already-defined elements.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: discovery depends on an observed mutation or custom-element definition
- confidence: sure

## Enter omits asynchronously restored controlled sizes from the resize report
- where: src/react/AffordanceHandle.tsx:1012 (AffordanceHandle.onKeyDown)
- scenario: Use a strip with overshoot set to hide. A controlled pane accepts the keyboard resize steps, then the user arms the separator and presses Enter. The placement owner accepts the requested restoration by updating its React placement prop after the event handler returns. Enter compares sizes immediately after hiding the victim, before the controlled width reaches the store. It emits no restoration report for that pane and installs no watcher to report the later change. The corresponding uncontrolled restoration is reported.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts, src/container-host/placement.ts
- size: design
- cause: restoration uses a synchronous comparison without tracking owner answers
- confidence: sure

## Detaching a handle from its own first resize can animate the final write
- where: src/react/AffordanceHandle.tsx:797 (AffordanceHandle.movePointer)
- scenario: A zone with a nonzero settle duration turns its affordances off with flushSync from a node.placementChanged listener during the first pointer resize sample, as the seam.resized regression test does. The handle's layout-effect cleanup calls finish before dispatch has returned and before either grab.wrote or the paint watch is set. Finish clears the active resize without asking the host to suppress transitions until the new sizes paint. With the panes still mounted, the resize can ease toward the pointer instead of being drawn immediately.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: resize paint tracking is initialized after synchronous teardown can run
- confidence: likely

## Removing the first pane can erase a surviving pane's resize report
- where: src/react/AffordanceHandle.tsx:149 (emitResize)
- scenario: Drag a neighbor-mode strip separator between two panels with default widths and no explicit placement size. The drag writes fixed sizes to both. While the pointer is down, the app unregisters the first panel, detaching its separator. The second panel keeps its newly written width, but the completion report omits it. The final capture tries to find the row through the now-missing first panel, falls back to capturing roots, and compares the second panel's empty baseline against another empty size.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: final size capture rediscovers the parent through a pane that can disappear
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
