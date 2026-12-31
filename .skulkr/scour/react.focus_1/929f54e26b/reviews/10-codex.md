## A frame still vouches for an excluded pane after a sibling frees its grid cell
- where: src/react/focus/drawn-frame.ts:77 (describesChild)
- scenario: A fixed-capacity grid draws A and leaves B unplaced. The host hides A with hideNode, which preserves childOrder and B's fields. Before React redraws, the current grid layout has room for B, but isCurrent(B, truth) still returns true. withGeometry can then use the obsolete exclusion to override the current layout's open result, including when the move announcer computes reachable panes.
- evidence: read
- severity: medium
- size: function
- cause: exclusion currency checks only the candidate and order identity
- confidence: sure

## A frame treats the pane's old exclusion as current after its size hint changes
- where: src/react/focus/drawn-frame.ts:22 (drawnChild)
- scenario: In a shelf layout with overflowMode: 'unplaced', a host reduces a pane's hints.preferredSize through setHints so it fits the shelf. The old frame still describes the child because it records no hints. Until the next geometry publication, the old unplaced report can override the layout's new open result against the live tree.
- evidence: read
- severity: medium
- size: function
- cause: layout hints omitted from the frame signature
- confidence: sure

## Focus ownership can carry across a store replacement after the old pane unmounts
- where: src/react/focus/FocusProvider.tsx:349 (FocusProvider)
- scenario: The caret is on a pane when the application replaces the Provider's store and remounts the rendered panes, such as when opening another document whose store already has a selection. Removal returns DOM focus to body. The focus effect skips its initial presentation because the caret is outside, but it keeps caretOurs from the previous store. A later mutation that preserves the replacement store's selected ID can then focus that pane as if it were restoring a caret the replacement store had owned.
- evidence: read
- severity: medium
- size: function
- cause: remembered caret ownership survives the store that established it
- confidence: sure

## A registered portaled pane can leave its slot projection without a focus scope update
- where: src/react/focus/pane-scopes.ts:71 (createPaneScopes.observe)
- scenario: A FocusProvider inside an open shadow root contains a slot. A mounted pane registers through observeScope while its portal mount is inside a light-DOM element assigned to that slot. Host code moves the mount under a different, unprojected light-DOM element while both direct light-DOM children stay in place. The slot assignments do not change. The visibility observer watches the external pane's subtree and its physical ancestors' attributes, which misses the parent child-list edits. No scope follow runs, so the roving entry can remain on the now-undrawn pane until another refresh.
- evidence: read
- severity: low
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: externally projected pane ancestry changes are missed
- confidence: likely

## A boxless focus root can miss reattachment inside a shadow tree
- where: src/react/focus/ancestry-watch.ts:37 (watchArrival)
- scenario: A mounted display:contents FocusProvider has content portaled into the shadow root of a display:contents custom-element host, so its light DOM contains no element with a box. The app removes its mount and, after observers process the removal, appends it inside another shadow root. The document's mutation observer cannot see that insertion. The arrival resize observer observes only the boxless root because its child traversal stops at the host's light DOM. The ancestry callback never rebinds the provider to its new shadow tree on arrival.
- evidence: read
- severity: low
- size: function
- cause: arrival probe skips rendered shadow descendants
- confidence: likely

## A collapsed frame still describes a group after its hidden child is shown
- where: src/react/focus/drawn-frame.ts:29 (drawnChild)
- scenario: Under collapse(), a visible group with one hidden child is drawn collapsed. The host shows that existing child through showNode. The collapse policy now sees a nonempty group, but the group's childOrder length, placement and own lifecycle are unchanged. The old collapsed geometry is still certified as current against the live tree, so withGeometry can keep the newly opened branch out of reachable focus results before the redraw.
- evidence: read
- severity: medium
- size: function
- cause: frame treats any registered descendant as visible content
- confidence: sure

## A delayed CSS reveal leaves the tab stop on the fallback pane until the effect ends
- where: src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)
- scenario: A selected pane previously hidden with visibility: hidden is revealed by an attribute-triggered animation with an entrance delay, visible keyframes, and a fixed box. The mutation refresh happens during the delay, so the fallback pane keeps tabindex 0. When the animation starts and makes the pane visible, neither its dimensions nor DOM attributes change. The focus provider misses the start event and keeps the stale tab stop until animationend. An infinite animation can leave it stale indefinitely.
- evidence: read
- severity: low
- size: line
- cause: CSS visibility monitoring subscribes only to completion and cancellation
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 7 findings, files read: 8 -->
