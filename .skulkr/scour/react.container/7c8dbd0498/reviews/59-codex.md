## A pointer bury can report a resize that it just restored
- where: src/react/AffordanceHandle.tsx:601 (AffordanceHandle.finish)
- scenario: Drag a strip seam with `resizeMode: 'neighbor'` and `overshoot: 'hide'` far enough to resize and arm a pane. A `node.transitioned` listener handles the hide by synchronously turning off the affordance layer with `flushSync`. The handle cleanup runs inside `endGesture`, after `pointer.current` was cleared and before `finish` clears the pending report, so it emits `seam.resized` even though the hide already restored the sizes and this gesture is documented to be silent.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: detach can drain a pending report during bury commit
- confidence: sure

## A suspended preset can leave its seam visible and operable
- where: src/react/ParentContext.tsx:294 (useChildRegistry.forget)
- scenario: Render a desktop Zone with `affordances` and `resizable: true`, and put a Panel inside a Suspense boundary within that Zone. A descendant update suspends the already visible panel and shows the fallback. React disconnects the panel's layout effects, so the binding calls `forget`, but its store registration survives and the Zone is outside the boundary. For an ordinary in-host shell `forget` does not notify the Zone, and the DOM observer only notifies for an order or portal-membership change. The Zone can keep the hidden panel's resize edges visible and operable. It should recompute its drawn layout when the registry loses the panel.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx
- size: line
- cause: removing a registry entry does not invalidate the rendered layout
- confidence: sure

## An unassigned light-DOM pane still counts as drawn by its host
- where: src/react/ParentContext.tsx:409 (useChildRegistry.drawsHere)
- scenario: Put Panels under an open-shadow web component within a desktop Zone with `affordances` and `resizable: true`, as in the slotted sibling-order fixture, and assign one panel's wrapper a slot name the component does not provide. The registry correctly excludes it from DOM sorting via `flatTreeContains`, but still tells the Zone that it draws the panel because `composedContains` follows the wrapper's light-DOM parent. The Zone can still draw resize edges for the invisible panel. A slot rename that takes away the panel's assignment can also leave the same edges visible, since neither the portal set nor sibling order has to change.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx
- size: function
- cause: drawn membership tracks composed ancestry instead of flat-tree membership
- confidence: sure

## Releasing Meta prematurely ends a held arrow key's resize report
- where: src/react/AffordanceHandle.tsx:943 (AffordanceHandle.onKeyUp)
- scenario: Hold a seam's ArrowRight key to resize, then tap and release Meta while continuing to hold the arrow, for example on Windows where releasing Meta does not stand in for releasing ArrowRight. The Meta keyup clears all tracked keys and emits `seam.resized` while ArrowRight is still down. Any subsequent repeats produce another report on ArrowRight keyup. The held arrow's resize should report once when the arrow comes up.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: unconditional Meta keyup clears unrelated resize keys
- confidence: sure

## A clamped floating move key can announce a later move by the application
- where: src/react/AffordanceHandle.tsx:150 (writeStands)
- scenario: Focus the drag handle of a floating pane at the left clamp and press ArrowLeft. The floating reducer writes a new container state even though the visible position stays put. The key leaves a pending announcement whose predicate checks only pane placement writes. A later application call to `setContainerState` moves that pane right while the handle stays focused. The empty placement check passes, and the live region announces the application's move as the result of ArrowLeft. The key that could not move the pane should stay silent.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: move ownership ignores strategy state writes
- confidence: sure

## Moving a floating pane emits a resize event with no resized panes
- where: src/react/AffordanceHandle.tsx:323 (AffordanceHandle.reportResize)
- scenario: Move a pane using the built-in floating strategy's drag handle and release it. The strategy updates its position in container state without changing any pane dimensions. The handle treats every strategy state change as a resize and emits `seam.resized` with empty `resized` and `held` lists. A subscriber should receive this event only for a resize, including strategy-owned resizes such as grid tracks.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: line
- cause: report gate equates any strategy state change with a resize
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx
<!-- done: 6 findings, files read: 6 -->
