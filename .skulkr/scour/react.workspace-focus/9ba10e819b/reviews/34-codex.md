## A zoomed scroll frame drops the consumer's flex basis
- where: src/react/useContainerLayout.ts:762 (zoomedScrollFrame)
- scenario: Put a scrollable Container in a horizontal flex layout with style={{ flex: '0 0 400px' }}, a designed width of 200px and view.scale of 0.5. Crossing below scale 1 moves the flex item to the frame, then overwrites the explicit basis with auto. The item now takes its computed frame width instead of honoring the authored flex allocation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional flex basis override
- confidence: sure

## Reverse-axis scroll compensation skips range changes on the other axis
- where: src/react/useContainerLayout.ts:995 (compensatedScroll)
- scenario: In an RTL desktop scroller, move a window diagonally so it creates a top overflow margin and increases the right overflow extent while leaving the left margin unchanged. The horizontal scroll offset remains relative to the new right edge, shifting the entire layout horizontally even though the style update is compensating the origin. The reverse-axis conversion using the old and new ranges is skipped because the horizontal margin delta is zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-margin early return skips reverse-axis range correction
- confidence: likely

## Registration listeners can bypass a preset's declared lock
- where: src/react/useNodeBinding.ts:308 (useNodeBinding)
- scenario: Mount a Panel with lock={{ move: true }} while an application subscriber to node.registered moves newly registered panels into an active tray. The Panel factory omits lock, registerNode commits and calls the subscriber, and the move succeeds before current.reconcile installs the lock. The panel starts in the wrong parent with its movement lock applied only afterward.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/presets/zone/Zone.tsx
- size: function
- cause: registration publishes before initial lock reconciliation
- confidence: sure

## Abandoned child renders can grow a mounted parent's registry
- where: src/react/useNodeBinding.ts:450 (useNodeBinding)
- scenario: Keep a Zone mounted and update a descendant Suspense boundary repeatedly with a new explicitly keyed Panel whose child suspends. Each attempted Panel render inserts its ID into the parent's observed set, but an abandoned Panel never reports or runs the cleanup that forgets its ID. If only the boundary's subtree updates, the Zone can remain mounted without taking the snapshot that clears these IDs.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx
- size: design
- cause: speculative render mutations in a committed registry
- confidence: likely

## Removing an explicitly parented pane can produce two history steps
- where: src/react/useNodeBinding.ts:384 (useNodeBinding)
- scenario: Keep a Zone with autoUnsplit and rehome mounted below a root, with two separately rendered Panels pointing at it by parentId. Unmount one Panel. Its store removal commits first and the Zone's unsplit runs in a second transaction on a microtask. A history subscriber can record the intermediate one-child group and require two undos for one removal.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: coalescence deferred outside the removal transaction
- confidence: sure

## A text-only display-contents grip fails to claim touch
- where: src/react/styles.css:134 (contents grip rules)
- scenario: In a reorder: 'handle' container, render a grip as a span with display: contents and a plain text label. The grip has no box for touch-action and its text forms an anonymous box that the child-element selector cannot match. A finger starting on the label can scroll the page and cancel the reorder instead of dragging the pane.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: touch claim reaches only element children
- confidence: likely

## In-place snapshot restore severs mounted preset ownership
- where: src/react/useNodeBinding.ts:227 (useNodeBinding)
- scenario: Serialize a store while a declarative Panel is mounted, then restore that snapshot into the same store through the documented undo path. Hydration rebuilds the Panel's lifecycle and preserves its owner metadata. The mounted binding's lifecycle check now fails, so changes to hidden, placement and other props are skipped and unmount leaves the restored node registered. hasJSXOwner still accepts the persisted token and can suppress the imperative renderer for this detached record.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts
- size: design
- cause: split ownership checks across wholesale record replacement
- confidence: sure

## A gesture can commit outside the undo transaction its release selected
- where: src/react/useGesture.ts:43 (useGesture)
- scenario: An undo label callback synchronously commits a React update with flushSync to clear a hook's undo option, then returns a label. Gesture.release has selected a transaction for the target, but the wrapper reads latest.current.undo again and invokes the commit directly. A commit such as removing several panes can consequently produce multiple undo steps.
- evidence: read
- severity: low
- fix: src/gesture.ts
- size: function
- cause: undo label and transaction read different committed options
- confidence: sure

## Data-attribute style changes leave logical overflow margins stale
- where: src/react/useContainerLayout.ts:589 (observeComputedStyles)
- scenario: Give a scrollable Container marginInlineStart and horizontal leading overflow. Switch an ancestor's data-locale attribute from an LTR locale to an RTL locale, using CSS attribute selectors to set direction. If the frame size stays fixed and this is an imperative attribute update, the observer never rereads the axes. The layout still treats inline-start as the left margin, leaving the negative-x content without its generated left gutter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed-style observation excludes attribute selectors
- confidence: sure

## Resize suppression can expire before a throttled release publishes
- where: src/react/useSettle.ts:60 (useResizePaintPending)
- scenario: Configure a Store with throttle.notifyMs of 100, then release a strip seam at a coordinate that writes one last size change. The resize flag is held for two animation frames and clears while the ContainerHost still sees the previous published size. When the final size publishes, the viewport and finalResize counter have already been consumed, so the panes ease to the final pointer position instead of painting it directly.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/useContainerLayout.ts
- size: design
- cause: paint suppression tracks elapsed frames instead of published geometry
- confidence: likely

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 10 findings, files read: 8 -->
