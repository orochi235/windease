## Abandoned JSX leaves nodes registered in the store
- where: src/react/useNodeBinding.ts:185 (useNodeBinding)
- scenario: A Panel registers during render and its content suspends before the Panel commits. The fallback then unmounts the suspended branch before it resolves. The Panel's cleanup was never installed, so the external store keeps the abandoned node and its child-order entry. Repeated abandoned mounts with fresh IDs accumulate entries.
- evidence: read
- severity: medium
- size: design
- cause: render-time registration has no abandoned-render cleanup
- confidence: sure

## Remounting a node under the same Provider can report a phantom duplicate after a render error
- where: src/react/useNodeBinding.ts:37 (abandoned)
- scenario: A child state update mounts a Panel with an explicit ID below an already-mounted Provider. The Panel registers, then its content throws. An error boundary resets below the Provider and remounts the Panel. The new useId token differs, but the Provider has not rendered again, so the retry reports a duplicate instead of recovering the abandoned registration.
- evidence: read
- severity: medium
- fix: src/react/Provider.tsx
- size: design
- cause: Provider render counter substitutes for JSX mount ownership
- confidence: sure

## A throttled store can make a newly mounted preset register twice
- where: src/react/useNodeBinding.ts:250 (useNodeBinding)
- scenario: Mount a Zone using a Store configured with a positive notifyMs, before the publication timer fires. Render registers the Zone in truth. The passive effect sees no published record, calls restore, and attempts the same registration again. Store.registerNode checks truth and throws DuplicateNodeError.
- evidence: read
- severity: high
- size: function
- cause: ownership checks use the lagged published record
- confidence: sure

## Discarded layout hosts stay subscribed to the store
- where: src/react/useContainerLayout.ts:128 (useContainerLayout)
- scenario: Render a Container in React StrictMode. React can discard one useMemo calculation, but each new ContainerHost subscribes immediately in its constructor. Only the retained host receives the effect cleanup. On a later move into that parent, both the live host and the discarded host can run strategy.land, so a custom land reducer can apply the arrival twice. The discarded host stays reachable from a long-lived store after unmount.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: design
- cause: constructor installs store subscriptions during render
- confidence: sure

## Replacing a scroll wrapper leaves layout tracking its detached predecessor
- where: src/react/useContainerLayout.ts:315 (useScrollOffset)
- scenario: A host changes a scroll wrapper's key or element type while retaining the same scrollRef object and keeping its Container mounted outside the replaced branch. The effect stays subscribed to the old element, so scrolling the replacement does not update sticky placements or keyboard navigation geometry. The overflow-origin listener has the same dependency issue at line 392, and its applied margins carry over to the new scroller.
- evidence: read
- severity: medium
- size: function
- cause: effects track ref identity instead of the bound element
- confidence: sure

## Removing scrollRef leaves the previous scroll offset in layout
- where: src/react/useContainerLayout.ts:315 (useScrollOffset)
- scenario: Switch a mounted Container from a scrolled wrapper to a non-scrolling layout by clearing scrollRef. The cleanup removes the listener, but the host retains the last nonzero scroll. Sticky positions and published focus geometry still use that offset after the scroller is gone.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: scroll teardown does not reset its layout input
- confidence: sure

## Inline root dimensions prevent workspace zoom from filling the workspace
- where: src/react/styles.css:175 (.windease-workspace-root[data-workspace-state="zoomed"])
- scenario: Give WorkspaceRoot style={{ width: 280, maxWidth: 280 }} and then zoom it in a wider workspace. The component keeps those inline sizing rules, which beat the zoom selector's width and max-width. The other roots disappear, but the selected root stays 280px wide instead of filling the workspace.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: zoom sizing loses to inline styles
- confidence: sure

## An outer reorder grip rule blocks scrolling on nested touch-scroll sources
- where: src/react/styles.css:132 ([data-windease-reorder="handle"] descendant selector)
- scenario: Nest a reorderable container inside a handle-reorder pane. Configure the inner container's handle-reorder children with touchScroll: 'hold' or true. Swiping an inner data-windease-handle still hits touch-action: none from the outer pane's descendant selector, preventing the swipe from scrolling.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: design
- cause: grip selector crosses nested source boundaries
- confidence: sure

## Unmounting a preset can unregister its imperative replacement
- where: src/react/useNodeBinding.ts:266 (useNodeBinding)
- scenario: An app unregisters a JSX-owned Panel from the store, registers an imperative replacement with the same ID, and removes the old Panel from JSX. The old cleanup checks only whether its ID exists, then forcibly unregisters the replacement and can cascade through the replacement's children.
- evidence: read
- severity: medium
- size: function
- cause: cleanup ignores the registration's ownership token
- confidence: sure

## An unfinished React render can replace callbacks for an active gesture
- where: src/react/useGesture.ts:13 (useGesture)
- scenario: A component starts a gesture on the current document. A transition renders the same hook with commit bound to a new document, but a descendant suspends and React keeps the current UI visible. Releasing the gesture on that UI reads the new commit callback from the shared ref and applies the armed target to the wrong document.
- evidence: read
- severity: medium
- size: function
- cause: callbacks are published during render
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
<!-- done: 10 findings, files read: 8 -->
