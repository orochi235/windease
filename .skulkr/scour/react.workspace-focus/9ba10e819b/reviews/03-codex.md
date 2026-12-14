## Layout hosts subscribe during render and leak when React discards the render
- where: src/react/useContainerLayout.ts:128 (useContainerLayout)
- scenario: Mount a zone against a long-lived consumer-owned store in StrictMode, or suspend its subtree on initial mount. The memo initializer constructs a host that immediately wires store and event subscriptions. The discarded host has no committed effect cleanup, so it remains subscribed after the visible zone unmounts. It can also run a strategy's land hook on subsequent arrivals even though no view owns it.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: design
- cause: subscription side effects in a render-time constructor
- confidence: sure

## Split previews ignore config changes at a stationary cursor
- where: src/react/useContainerLayout.ts:151 (useContainerLayout)
- scenario: A caller replaces preview.split.config with a different gap or padding while keeping the source, target, axis, edge and pointer unchanged. The effect key stays unchanged and layout retains the old split geometry. Even sending the new preview to the existing host directly would hit its equality check, which also excludes config.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: split config omitted from preview equality
- confidence: sure

## Scroll geometry stays bound to a replaced scroll element
- where: src/react/useContainerLayout.ts:315 (useScrollOffset)
- scenario: A host keeps a Container mounted and swaps its scroll wrapper DOM element using the same scrollRef object, or attaches that ref after an initially conditional scroller appears. Scrolling the current element never reaches the host, so sticky geometry and keyboard navigation still use an old or zero offset. useOverflowOrigin also keeps its scroll listener on the old element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll effects depend on ref identity instead of the committed element
- confidence: sure

## Removing scrollRef leaves the old scroll offset in layout
- where: src/react/useContainerLayout.ts:315 (useScrollOffset)
- scenario: A container has been scrolled down, then its host removes the scroll wrapper and stops passing scrollRef. The effect removes the listener but observeScroll's teardown leaves the published offset as it was. Sticky placements and focus geometry continue to account for scrolling that is no longer present.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: unbinding a scroller does not reset the host's offset
- confidence: sure

## Replacing a scroller does not restore the overflow origin
- where: src/react/useContainerLayout.ts:403 (useOverflowOrigin)
- scenario: A desktop layout has a window at x = -100 and its scroller has been compensated to scrollLeft = 100. The host switches to a fresh scroller while preserving the container and its layout. Even with a new ref object, the hook subtracts the old scroller's applied margin from the same current margin and applies zero correction, shifting every window right by 100 pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applied margin is retained across scroll element changes
- confidence: sure

## Abandoned JSX registrations survive when the fallback omits the node
- where: src/react/useNodeBinding.ts:184 (useNodeBinding)
- scenario: A controlled store outlives an error boundary. A newly mounted Zone registers during render and its content throws. The boundary renders a fallback without the Zone. No cleanup was installed, so the Zone remains in rootIds and its registration pass remains recorded indefinitely.
- evidence: read
- severity: medium
- fix: src/react/Provider.tsx
- size: design
- cause: speculative registration has no cleanup when it never commits
- confidence: sure

## An error-boundary retry under the same Provider reports a duplicate JSX id
- where: src/react/useNodeBinding.ts:195 (useNodeBinding)
- scenario: With a stable Provider above an error boundary, a child below a Zone with an explicit id throws on initial mount. After fixing the underlying error, retry the boundary locally. The Zone gets a fresh React owner token but the unchanged Provider pass makes abandoned() return false, so the retry throws the duplicate-id error instead of mounting.
- evidence: read
- severity: medium
- fix: src/react/Provider.tsx
- size: design
- cause: a Provider render is used as a proxy for a descendant mount attempt
- confidence: sure

## StrictMode effect replay rehomes children before the zone actually unmounts
- where: src/react/useNodeBinding.ts:259 (useNodeBinding)
- scenario: Mount a Zone with rehome pointing at a second container, and register an imperative child under the Zone from a layout effect. StrictMode runs the Zone's passive cleanup during the initial mount. That cleanup moves the child to the other container. The replay restores the Zone but leaves the child in the destination, so it has moved despite no actual unmount.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: destructive unmount behavior also runs during effect replay
- confidence: sure

## Taking over an abandoned registration preserves the abandoned node's shape
- where: src/react/useNodeBinding.ts:195 (useNodeBinding)
- scenario: A render creates an explicit-id Zone under parent A and fails below it. An ancestor rerender starts a new Provider pass and the replacement Zone with that id specifies parent B. The abandoned path changes the owner marker but skips the factory, so the recovered Zone remains a child of A. The same stale data can affect factory-only fields such as its initial strategy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: abandoned node takeover changes ownership without rebuilding the node
- confidence: sure

## Fitted zones keep observing a detached frame after their wrapper changes
- where: src/react/useContainerLayout.ts:261 (useViewBinding)
- scenario: A fitted Zone is nested inside another preset. Switch the parent's layout from flow to placed so PresetShell adds an AbsoluteWrapper around the fitted frame. The inner frame is replaced while fit, viewport, frameRef identity and setView stay the same. The fit observer remains attached to the old frame, so future changes to the current frame do not update the scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit observation is keyed by ref identity instead of the committed frame
- confidence: sure

## Releasing one touch seam resumes animations during the remaining touch drag
- where: src/react/useSettle.ts:74 (useSettle)
- scenario: Use two fingers on separate gutters of a container with a fixed viewport, then release one finger and keep dragging the other. Both handles support independent pointer capture, but either handle's end reports null to the shared setter. The container and nested panes resume settling while the second gutter is still being dragged.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: design
- cause: one nullable id represents multiple independent active handles
- confidence: sure

## An uncommitted render can change where an active gesture commits
- where: src/react/useGesture.ts:13 (useGesture)
- scenario: A caller uses useGesture with a commit callback bound to the current document. While an armed gesture is visible, a transition renders the hook for a different document and then suspends a descendant. Releasing on the still-visible old document calls the callback that the suspended render wrote into latest.current and changes the new document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the shared callback ref is mutated before commit
- confidence: sure

## Inline WorkspaceRoot styles override hidden and zoomed states
- where: src/react/styles.css:170 (workspace state rules)
- scenario: Give WorkspaceRoot style={{ display: 'flex', width: 320 }}. When another root is zoomed, this root remains visible because inline display wins over the withheld selector. When this root itself is zoomed, its inline width still wins over width: auto and prevents it from filling the workspace.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: stylesheet state rules lose to the component's supported inline styles
- confidence: sure

## An outer reorder grip rule prevents scrolling on a nested touch-enabled grip
- where: src/react/styles.css:132 (handle touch-action selector)
- scenario: Nest a container with reorder: 'handle' and touchScroll: 'hold' inside a pane whose own parent enables reorder: 'handle' with default touch behavior. The outer wrapper's descendant selector matches the inner grip and applies touch-action: none. The nearest-wrapper event check correctly gives the press to the inner pane, but a swipe on its grip cannot scroll as hold mode promises.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descendant selector crosses nested reorder-source boundaries
- confidence: sure

## The stylesheet's import example names an unexported package path
- where: src/react/styles.css:34 (stylesheet import example)
- scenario: Copy the import into an app using the published package. The resolver cannot load @windease/react/styles.css because package.json publishes the sheet at windease/styles.css.
- evidence: read
- severity: low
- fix:
- size: line
- cause: obsolete package name in the example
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

<!-- done: 15 findings, files read: 8 -->
