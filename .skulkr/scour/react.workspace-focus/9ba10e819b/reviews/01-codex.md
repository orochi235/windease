## Constructing a layout host during render leaks store subscriptions when React discards the render
- where: src/react/useContainerLayout.ts:127 (useContainerLayout)
- scenario: Mount a Container under Strict Mode or render one in a subtree that suspends before its first commit. The ContainerHost constructor subscribes to the store and its event bus immediately. The discarded host never runs the effect that installs destroy(), so a long-lived store retains it and keeps invoking its handlers.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host.ts
- size: design
- cause: subscription side effects in a render-time constructor
- confidence: sure

## Split previews ignore changes to the prospective group's config
- where: src/react/useContainerLayout.ts:151 (useContainerLayout)
- scenario: Keep a split preview on the same target, edge and cursor and change the prospective strip's gap from 0 to 16. The hook's preview key stays the same and the previous layout remains. The host's setPreview equality also omits split.config, so updating just the hook would still leave the preview unchanged.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host.ts
- size: function
- cause: incomplete preview equality at both boundaries
- confidence: sure

## Replacing a scroller under a stable ref leaves layout attached to the old element
- where: src/react/useContainerLayout.ts:315 (useScrollOffset)
- scenario: Keep a Container mounted beside an independently rendered scroll element whose DOM tag or key changes. The stable scrollRef points at the replacement, but the effect only checks ref and callback identity. Scrolling the new element no longer updates sticky placements or focus geometry and the old element keeps its listener.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: effect tracks ref identity instead of the bound element
- confidence: sure

## Clearing an explicit viewport can leave the old dimensions active indefinitely
- where: src/react/useContainerLayout.ts:142 (useContainerLayout)
- scenario: A custom host calls useContainerLayout with a fixed 800×600 viewport and no element ref, then removes the explicit viewport while its measurement element is unavailable. The hook continues returning the 800×600 layout even though it has no current viewport source. A fresh mount with those same inputs has no layout viewport.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts, src/container-host.ts
- size: function
- cause: viewport binding never clears its last measurement
- confidence: sure

## Turning off scroll tracking leaves sticky panes at the old scroll offset
- where: src/react/useContainerLayout.ts:318 (useScrollOffset)
- scenario: Scroll a sticky strip to x=120, then switch its host out of scroll mode by removing scrollRef while keeping the Container mounted. The listener is removed but ContainerHost.observeScroll's teardown leaves its stored offset at 120, so the rendered sticky position and published geometry still compensate for a scroll that is no longer tracked.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host.ts
- size: function
- cause: detachment preserves the last scroll sample
- confidence: sure

## Overflow-origin compensation is lost when a scroller is attached late
- where: src/react/useContainerLayout.ts:403 (useOverflowOrigin)
- scenario: A desktop with a 60px left overflow margin renders before a separately mounted scroll element becomes available. The first layout effect finds null. Attaching that element later through the same ref and leaving the margin unchanged never reruns the effect, so the desktop opens 60px to the right of its intended origin. A replacement scroll element with the same margin has the same problem.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: origin bookkeeping ignores scroller element identity
- confidence: sure

## Pointer-fed strategies receive screen pixels in a zoomed container
- where: src/react/useContainerLayout.ts:177 (useContainerLayout)
- scenario: Render a pointer-aware Container with view.scale=2 and move 100 screen pixels from its left edge. The hook binds ContainerHost.observePointer, which subtracts the screen-space origin and forwards x=100. A strategy comparing that position to its placements needs x=50 in layout pixels, as the drag-preview cursor already supplies.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host.ts
- size: function
- cause: pointer binding omits conversion to layout coordinates
- confidence: sure

## A workspace zoom keeps the root's inline dimensions
- where: src/react/styles.css:175 (zoomed workspace root rule)
- scenario: Size a sidebar with WorkspaceRoot style={{ width: 240 }} and zoom it. WorkspaceRoot still emits the caller's inline width. That width beats the stylesheet's width:auto, so the absolutely positioned root stays 240px wide instead of filling the workspace.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: zoom size reset loses to inline styles
- confidence: sure

## An outer handle-reorder source disables touch scrolling on a nested hold grip
- where: src/react/styles.css:132 (handle reorder touch-action rule)
- scenario: Nest a container with reorder:'handle' and touchScroll:'hold' inside a pane that belongs to an ordinary reorder:'handle' container. The outer wrapper's descendant selector still assigns touch-action:none to the inner marked grip. A swipe from the inner grip cannot scroll the page, even though the nearest source explicitly requested that behavior.
- evidence: read
- severity: medium
- fix: src/react/styles.css, src/react/dnd/useReorderSources.ts
- size: function
- cause: descendant selector crosses nested source boundaries
- confidence: sure

## Discarded preset renders leave their store nodes registered
- where: src/react/useNodeBinding.ts:174 (registerWithOwner)
- scenario: A root Zone registers during render, then one of its children throws and an error boundary commits its fallback in the same Provider. The Zone never installs its cleanup, so it remains in store.rootIds and its registration-pass entry remains in the per-store map. With auto IDs, later attempts can leave a new node on each failure.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: render-time mutations have no abort cleanup
- confidence: sure

## Retrying an abandoned preset can either reject its own ID or inherit a stale node
- where: src/react/useNodeBinding.ts:196 (useNodeBinding)
- scenario: An error boundary inside a Provider retries a preset with the same explicit ID after a descendant threw before commit. If the Provider has not rendered again, the new owner has the same recorded pass and gets a duplicate-mount exception. If the Provider did render again, takeover only changes the ownership marker. Retrying with a different initial strategy or parent therefore commits the prior failed attempt's node.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/Provider.tsx
- size: design
- cause: provider render number substitutes for registration ownership and takeover skips the factory
- confidence: sure

## A preset's cleanup unregisters an imperative replacement with the same ID
- where: src/react/useNodeBinding.ts:266 (useNodeBinding)
- scenario: Imperative host code unregisters a JSX-owned panel, registers a replacement with the same ID, and removes the old panel from JSX. The old effect cleanup only checks whether the ID exists, so it destroys the replacement and can cascade into its children.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: teardown checks existence without verifying ownership
- confidence: sure

## Strict Mode replay can rehome imperative children of a zone that stays mounted
- where: src/react/useNodeBinding.ts:268 (useNodeBinding)
- scenario: Mount a Zone with rehome set to an existing target and register an imperative child in a descendant mount effect that leaves ownership with the store. Strict Mode's simulated unmount moves that child to the target. Replay restores the Zone itself, but never moves its child back, so development starts with a different tree from production.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: replay performs irreversible unmount behavior before rebuilding only preset nodes
- confidence: sure

## Gesture events can invoke callbacks from a suspended render
- where: src/react/useGesture.ts:13 (useGesture)
- scenario: During an active gesture, a transition renders its owner with a new commit callback and a descendant suspends. The old screen stays interactive, but releasing on it calls the new render's callback through the shared ref, so the release can mutate the new destination before it commits.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: function
- cause: imperative callbacks are published before React commits their render
- confidence: sure

## Hiding and revealing a container can leave resize animation suppression stuck
- where: src/react/useSettle.ts:51 (useViewportResized)
- scenario: A viewport resize sets the suppression ref and schedules its release two frames later. If a Suspense boundary hides the already committed container before that callback runs, layout-effect cleanup cancels the frame. Revealing with the same viewport preserves the true ref and schedules no replacement, so subsequent rearranges stay unanimated until another resize.
- evidence: read
- severity: low
- fix: src/react/useSettle.ts
- size: line
- cause: frame cleanup leaves the suppression flag set
- confidence: sure

## An auto-measured scroll layout alternates between the viewport and the overflow extent
- where: src/react/useContainerLayout.ts:148 (useContainerLayout)
- scenario: Follow the README's scrollRef example without a fixed viewport. Put a vertical strip with three fixed 200px panes inside a 400px-tall scroller. The hook measures the same inner box that scrollExtentStyle grows to 600px. At that measurement the strategy reports no overflow and the box returns to 100% height, so ResizeObserver sees 400px again and the cycle repeats.
- evidence: read
- severity: high
- fix: src/react/useContainerLayout.ts, src/react/Container.tsx, src/react/presets.tsx
- size: design
- cause: rendered overflow extent feeds back into viewport measurement
- confidence: sure

## The React affordance API documents persistent strategy state as unsnapshotted
- where: src/react/useContainerLayout.ts:41 (ContainerLayout.dispatchAffordance)
- scenario: A custom strategy's reduce callback returns a selection in strategy state. A host author following the React API comment would expect serialize and deserialize to discard it, but dispatchAffordance writes container.state and snapshot.ts serializes and restores that field.
- evidence: read
- severity: low
- fix: src/react/useContainerLayout.ts
- size: line
- cause: API comment predates persistent container state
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

<!-- done: 16 findings, files read: 8 -->
