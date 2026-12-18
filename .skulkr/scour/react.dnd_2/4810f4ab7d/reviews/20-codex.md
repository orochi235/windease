## A nested split can still draw when the hovered container disables split previews
- where: src/react/dnd/useDropPreview.ts:91 (useDropPreview)
- scenario: Give an outer Container splitPreview="none" and a custom dropIntent that splits onto a pane inside a nested Container with the default preview mode. The nested host identifies itself as the split target and enables its own layout and shade with its local mode. The split resolved by the outer Container still draws despite its opt-out. The reverse configuration can also let an ancestor reflow from a trial when the host drawing the pane has opted out.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx
- size: design
- cause: split preview mode resolved independently at each destination host
- confidence: likely

## CSS changes can leave the hover stamped on a target that moved away
- where: src/react/dnd/useDropTarget.ts:100 (useDropRegistration)
- scenario: While an accepted target is under a stationary cursor, move the target or its ancestor away using a class that applies a CSS translation. The mutation is observed, but the eligible element and ancestry are still the same, so the controller never refreshes that hover. The highlight and preview stay active at the old pointer position until another input triggers a sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation observer checks eligibility and ancestry only
- confidence: sure

## The drop registration keeps a detached target after the drag ends
- where: src/react/dnd/useDropTarget.ts:81 (useDropRegistration)
- scenario: Keep a component using useDropTarget mounted while a descendant renders or removes the DOM node assigned to the passed ref. Drag over the node, finish the drag, then remove that descendant from its own state. Observation stops on drag end, but the ancestry set and painted pointer still hold the node and its old ancestors. Since the hook owner did not render, the detached subtree can remain strongly reachable for the lifetime of an idle registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stopped watcher retains its last observed elements
- confidence: sure

## A stack tab strip can miss a change to the parent's tab membership rules
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Render a memoized tab strip outside the layout scope for desktopStrategy(stackStrategy). A is an explicit icon and the active tab, and B is minimized. Switch the desktop config from minimize="shade" to minimize="icon" using updateContainerConfig. B should join the stack's tabs, but the child snapshots still contain the same records and the fallback active ID is still A. Neither subscription rerenders the tab strip, so B stays missing until an unrelated render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriptions omit parent changes that alter tabs without altering the active ID
- confidence: sure

## A flowed paged stack can report the active tab from another page
- where: src/react/dnd/useStack.ts:82 (useStack)
- scenario: Use pageStrategy(stackStrategy) in flowed mode with visible A and B, one tab body per page, and show the second page. An external tab strip using useStack without the stack's LayoutContext passes both items to bare stackStrategy.shownChildren and reports A as active even while the body shows B. The fallback never applies the flowed page selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-scope active tab fallback discards flowed pagination
- confidence: sure

## A slotted reorder handle responds to mouse drags but leaves immediate touch drags to scrolling
- where: src/react/dnd/useReorderSources.ts:232 (bindHandlePolicy)
- scenario: Render an order-managed pane in an open shadow root with a slot in its chrome, and assign a light-DOM span marked data-windease-handle to that slot. The pointer event's composed path puts the grip inside the pane, so the reorder handler accepts it. The policy binder sees only DOM descendants of the pane and never marks the assigned span. Its default touch-action lets the browser cancel a swipe before the drag threshold, even though the same handle works with a mouse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: touch policy discovery uses DOM descendants while pointer ownership uses composed ancestry
- confidence: sure

## Quarter-turning a flow flex row leaves its insertion axis horizontal
- where: src/react/dnd/useDropIntentTarget.ts:732 (useDropIntentTarget)
- scenario: Rotate a CSS flow Container with a horizontal, non-wrapping flex row by 90 degrees. Its equally sized panes now have distinct screen y positions and the same screen x midpoint. The resolver continues scanning x midpoints, so dragging from the visible top seam to the bottom seam without changing x asks for the same index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen-axis conversion is limited to strategy-driven rows
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
