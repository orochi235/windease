## useGesture drops the interruptible commit option
- where: src/react/useGesture.ts:33 (useGesture)
- scenario: A host supplies interruptibleCommit: true and calls cancel from its commit callback when admission is revoked. The hook's Gesture ignores that cancellation and release reports a commit, whereas the same options passed directly to Gesture let the host end the gesture as canceled.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: option omitted from the forwarding wrapper
- confidence: sure

## A gesture can start while Suspense has hidden its component
- where: src/react/useGesture.ts:26 (useGesture)
- scenario: A parent retains the Gesture, for example to feed it from a global keyboard handler, and a synchronous suspension replaces its child with a fallback. The child's layout cleanup cancels the current gesture, but its insertion effect remains mounted. A later shortcut can begin, arm and commit another gesture against the hidden child.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: start permission follows insertion lifetime instead of layout visibility
- confidence: sure

## Revealing a suspended layout can leave it disconnected from host updates
- where: src/react/useContainerLayout.ts:243 (useDropContainerLayout)
- scenario: A mounted container inside Suspense is hidden by a fallback, then revealed with the same ID and registry. Hiding runs the layout-effect cleanup, which destroys the host and clears its listeners. The external-store subscription is a passive effect, so a Suspense hide/reveal that preserves passive effects never reinstalls that listener. Later host changes, such as pointer-driven layout or a scroll offset, can sit undisplayed until another React update renders the container.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: host teardown clears a subscription owned by a different effect lifetime
- confidence: likely

## A replaced scroller can retain its listener and miss its new scroll offset
- where: src/react/useContainerLayout.ts:155 (useElementBinding)
- scenario: A child that owns the scroller swaps a keyed element behind the same ref while the component using useContainerLayout or useScrollOffset stays mounted without rendering. If the old element is already display:none and has reported zero size, detaching it need not deliver another resize. The hook observes only the old element and keeps its listener there, so scrolling the replacement does not update sticky placements or focus geometry.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: ref replacement is inferred from a resize of the old element
- confidence: likely

## Zoomed scroll frames discard trailing margins declared in CSS classes
- where: src/react/useContainerLayout.ts:691 (zoomedScrollFrame), src/react/useContainerLayout.ts:752 (useZoomedScrollFrame)
- scenario: Give a scrollable Container a class with margin-right: 24px and margin-bottom: 12px, then change its view scale from 1 to 0.5. The content box becomes absolute and the new frame contributes neither trailing margin to the parent layout, so neighboring items and the scroll extent lose that space. The same margins passed through the style prop are carried by the frame.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: measured CSS margins cover only left and top
- confidence: sure

## Zoomed layout freezes CSS-driven flex and grid placement until a render or resize
- where: src/react/useContainerLayout.ts:781 (useZoomedScrollFrame)
- scenario: A scrollable zoomed Container uses a class with order: -1 under a media query and order: 1 outside it. The viewport and box have fixed dimensions. Crossing the breakpoint updates the computed order on the absolute inner box, but neither size observer fires and the flex-item frame keeps its old inline order. The container stays on the wrong side of its siblings.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a size-only observer drives a cache of computed item styles
- confidence: sure

## Scroll origin compensation uses a stale range when overflow changes independently
- where: src/react/useContainerLayout.ts:851 (useOverflowOrigin)
- scenario: In an RTL scroller of fixed width, an image in a neighboring item loads and increases the horizontal scroll range from 200 to 300 without rendering the Container or resizing the scroller. The user scrolls to -50. A later container update adds 20px of leading margin and grows the range to 320. Compensation uses the cached range of 200 and requests -150 instead of retaining -50, moving the layout origin by 100px.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: previous scroll range is tracked only on scroller resize or React commit
- confidence: sure

## A nested container can animate the final update of its ancestor's resize
- where: src/react/useSettle.ts:102 (useSettle)
- scenario: A parent seam controls a pane through onPlacementChange. The host uses the final callback to change layout options in a nested container whose designed viewport stays fixed. On pointerup the ancestor suppresses its own settle while applying the final update, but publishes resizing=false immediately. The descendant sees neither a viewport change nor a final-resize revision of its own, so its children ease to the final layout while the parent snaps into place.
- evidence: read
- severity: medium
- fix: src/react/resize-gesture.ts
- size: function
- cause: the resize context drops suppression before the ancestor's final paint
- confidence: sure

## A registration listener can remove a preset before its initial reconcile
- where: src/react/useNodeBinding.ts:294 (useNodeBinding, attempt)
- scenario: A store listener enforces a limit by unregistering a newly registered Panel as soon as it receives node.registered. With a declared meta prop, registerNode returns after that listener has committed the removal, but the binding calls its initial reconcile anyway. The reconcile calls setMeta on the missing ID and the binding rethrows the error from its layout effect. If the listener supplied an imperative replacement under the same ID, reconcile instead writes the departing JSX panel's props onto that replacement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: initial reconciliation assumes the registered record survives synchronous event delivery
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 9 findings, files read: 8 -->
