## Inline reorder grips other than spans lose touch drags
- where: src/react/styles.css:137 (claimed grip display rule)
- scenario: Put the documented data-windease-handle attribute on an inline icon wrapper rendered as an i or b inside a reorder: 'handle' pane → the grip receives touch-action: none but stays a non-replaced inline box, to which touch-action does not apply. A finger moving along a scrollable axis can scroll and cancel the reorder. The claimed grip should suppress the browser gesture just as a span grip does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only spans are promoted to boxes that honor touch-action
- confidence: sure

## A scroller mounted by another component can go unobserved
- where: src/react/useContainerLayout.ts:127 (useElementBinding)
- scenario: Pass a Container and its scrollRef to a wrapper component as props. Let the wrapper attach that ref to its existing div when the user enables scrolling from local state, while preserving its children. If the Container committed with a null ref, there is no observer to notice the attachment and the Container can bail out of the wrapper's update. Scroll and viewport measurement stay unbound until an unrelated Container commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are only sampled during the binding component's commits and size notifications from an already-bound element
- confidence: sure

## Zoomed scrolling clips content when CSS supplies the box width
- where: src/react/useContainerLayout.ts:629 (zoomedScrollFrame)
- scenario: Give a scroll wrapper a width of 300px and its Container a CSS width of 600px through style, with view.scale of 0.5 and no fixed viewport. Use an ordinary strip whose panes fit the 300px layout viewport, and give the inner box a background or consumer overlay that fills its CSS width. The helper sizes the clipping frame to 150px but forwards the 600px width to the transformed box, whose visible width is 300px. Half the authored box is clipped even though the full box fits the scroller.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: the clip uses layout viewport dimensions while the rendered box can override those dimensions
- confidence: sure

## Removing a scroll wrapper retains its detached DOM subtree
- where: src/react/useContainerLayout.ts:688 (useOverflowOrigin)
- scenario: Keep a Container mounted while switching from an optional scrolling wrapper to an unscrolled presentation. The scroll binding removes its listener and clears its own connection, but the last scroll sample still holds the wrapper in known.current. With no replacement scroll element, the detached wrapper and any remaining descendants stay reachable for the Container's lifetime.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scroll sample keeps an element reference after teardown
- confidence: sure

## An imperative promotion leaves children waiting after the parent becomes a container
- where: src/react/useNodeBinding.ts:250 (useNodeBinding registration attempt)
- scenario: Start with a Panel locked on arrange, then declare its container and a nested Panel, as in the existing deferred-promotion test. While it is waiting, use withLocksSuspended and ensureContainer to promote the parent, leaving its lock prop unchanged. The parent observes the new strategy, but its insertion effect sees a container already exists and skips ready. Initial waiters have no container.added listener, so the child remains unregistered or throws a parent-without-container error if it renders again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial deferred waiters only wake for promotions performed inside the binding
- confidence: sure

## A surviving group's automatic collapse becomes a separate undo step
- where: src/react/useNodeBinding.ts:346 (useNodeBinding teardown)
- scenario: Keep a nested Zone with autoUnsplit and a rehome prop mounted, and remove one of its two panes from JSX. The child unregister transaction ends with the group holding one pane. A microtask lifts the survivor and destroys the group in a separate transaction. A history subscriber recording transaction-end snapshots sees two changes for the removal, and the first undo restores the intermediate one-pane group instead of the removed pane.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/options.ts
- size: design
- cause: every child teardown defers coalescence when the parent's rehome prop is set
- confidence: sure

## Unmount throws and leaves nodes behind when the rehome destination is destroyed
- where: src/react/useNodeBinding.ts:117 (rehomeTarget)
- scenario: Give a Zone a rehome destination, send destroy to the destination's lifecycle as in the store rehome tests, then remove the source Zone from JSX. The destination's store record still has container capability, so teardown passes it to unregisterNode. The store rejects it with rehome-destroyed-parent after the JSX binding has dropped ownership, leaving the source and its children registered. Teardown should cascade when the destination cannot take children.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rehome eligibility checks capability and ancestry but skips lifecycle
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

<!-- done: 7 findings, files read: 8 -->
