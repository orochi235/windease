## Inline reorder grips other than spans can lose touch drags to scrolling
- where: src/react/styles.css:133 (claim grip rules)
- scenario: Use reorder: 'handle' with an ordinary inline <i data-windease-handle> icon inside a scrollable strip. The grip gets the claim marker and touch-action: none, but touch-action does not apply to non-replaced inline elements, and only spans get an inline-block box. A finger dragging the icon can scroll and cancel the drag instead of moving the pane.
- evidence: read
- severity: medium
- size: line
- cause: claim grip box rule restricted to spans
- confidence: sure

## Unmount cancellation can leave the returned Gesture active
- where: src/react/useGesture.ts:49 (useGesture)
- scenario: A host holds the returned gesture and shares an onEnd handler that starts the next queued operation. Unmount while the first operation is active. Gesture.cancel marks it idle and calls onEnd, which can immediately call begin on the same instance because its refusal callback has no mount guard. The obsolete gesture remains active and can be offered a target and released through the retained handle.
- evidence: read
- severity: low
- size: function
- cause: cancellation allows reentrant begin during teardown
- confidence: sure

## Ref targets that first appear in a descendant-only commit stay unbound
- where: src/react/useContainerLayout.ts:114 (useElementBinding)
- scenario: Call useContainerLayout with a viewport ref passed to a child that mounts its measured div when its own loading state clears. The hook first sees null, installs no observer, and never sees the assignment if only the child renders. The layout stays without a viewport until an unrelated render of the hook's owner. A late-mounted scroll or pointer ref can miss its listener for the same reason.
- evidence: read
- severity: medium
- size: design
- cause: ref changes discovered only by owner commits or observations of an existing target
- confidence: sure

## Overflow compensation assumes horizontal writing on the scroller
- where: src/react/useContainerLayout.ts:640 (useOverflowOrigin)
- scenario: Use a scroll wrapper with writing-mode: vertical-rl and direction: ltr, then move a desktop pane past the left edge. The wrapper scrolls horizontally toward negative scrollLeft, but the hook takes the LTR branch and adds a positive delta as if zero were the physical left edge. The browser clamps the correction and the other panes shift on screen. A reversed vertical scroll axis likewise uses the forward-only top branch.
- evidence: read
- severity: medium
- size: function
- cause: scroll origins inferred from direction alone
- confidence: sure

## A zoomed-out scroll frame clips content when the box has authored margins
- where: src/react/useContainerLayout.ts:572 (zoomedScrollFrame)
- scenario: Supply a scrollRef, view scale 0.5 and style={{ marginLeft: 24 }} on a Container with a 200px viewport. The absolutely positioned box starts 24px into the frame and draws to x=124, but the frame is only 100px wide because it sizes from the generated extent and omits the authored margin. Its overflow clip cuts off the last 24px, which the scroller cannot reach. The top axis has the same issue with marginTop.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: clip extent counts only layout-generated margins
- confidence: sure

## A pending container promotion can throw when the new subtree has grandchildren
- where: src/react/useNodeBinding.ts:358 (useNodeBinding layout effect)
- scenario: An existing Panel has lock.arrange and no container. Keep the lock and give it a container prop with a new Zone containing another Panel. Preparation is deferred until unlock and marks only the original Panel pending. The Zone waits for that Panel and is still absent from the store when its child runs its layout effect. The grandchild throws a missing-parent error because its immediate parent is absent and has no pending marker. A single-level child waits successfully for the same promotion.
- evidence: read
- severity: medium
- size: function
- cause: pending registration recognized only one level deep
- confidence: sure

## Imperative promotion can strand children already waiting on a locked declarative promotion
- where: src/react/useNodeBinding.ts:219 (useNodeBinding parent waiter)
- scenario: Add a container prop and a child Panel to an existing arrange-locked leaf Panel. The child waits and its first layout effect allows the pending promotion. An imperative host then promotes the leaf using store.ensureContainer with force. The initial waiter did not subscribe to container.added, and subsequent insertion effects skip prepareContainer and ready because the parent already has its capability. The child stays unregistered, and a later child render can throw once the pending marker is cleared.
- evidence: read
- severity: medium
- size: function
- cause: initial parent waiters only wake through JSX registration or promotion
- confidence: sure

## Rehome destroys separately mounted JSX children that survive the source zone
- where: src/react/useNodeBinding.ts:302 (useNodeBinding insertion cleanup)
- scenario: Render a worktree Zone with rehome pointing to a main Zone. Render a separate sibling <Panel parentId={worktreeId}> that stays mounted when the worktree Zone is removed. The cleanup puts the Panel in DESTROY_BEFORE_REHOME because its declared parent matches the removed id, even though its owning JSX survives. Its store record is destroyed and its binding waits for a worktree replacement instead of following the other surviving children into main.
- evidence: read
- severity: medium
- size: design
- cause: declared parent used as a proxy for whether the child's JSX is unmounting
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

<!-- done: 8 findings, files read: 8 -->
