## Keyboard reveal can focus the wrong workspace's provisional root
- where: src/react/reveal-focus.ts:191 (revealAndFocus)
- scenario: Render two workspaces under one focus binding, both rendering the same store root. Activate the reveal button in the second workspace → the binding-wide provisional-root search can focus the first workspace's copy, while the unbound search explicitly requires the initiating workspace. The provisional caret should land in the workspace that offered the reveal.
- evidence: read
- severity: medium
- size: function
- cause: provisional-root search drops workspace ownership under a focus binding
- confidence: sure

## A quarter-turned workspace root puts horizontal seam writes on the wrong CSS axis
- where: src/react/workspace-measure.ts:286 (measure)
- scenario: Set `rotate: 90deg` on a 200×100 root in a horizontal workspace seam. Its drawn width is 100, so measurement reports a horizontal scale of 0.5. A seam request for 120 workspace pixels then writes CSS width 240, but the drawn width still comes from CSS height and stays 100. The seam should resize the visible horizontal extent.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: an axis-changing transform is represented as independent scales
- confidence: sure

## A collapsed clip path can leave an operable seam after rotation
- where: src/react/workspace-clip-path.ts:118 (clipPathBounds)
- scenario: Animate a positioned frame around a workspace root to `clip-path: inset(50% 0)` under a 45-degree rotation. The clip has zero area, but transforming its collapsed line produces a bounding rectangle with positive width and height. When that rectangle spans the seam, the empty frame still supplies a visible, operable handle.
- evidence: read
- severity: medium
- size: function
- cause: a zero-area clip is expanded into a positive-area bounding box
- confidence: sure

## A zoomed-out absolutely positioned container loses its authored size transitions
- where: src/react/zoomed-footprint.ts:181 (Footprint.settle)
- scenario: Render a scrollable Container at scale 0.5 with `position: absolute` and a CSS width transition. Change its width → the change snaps because the footprint code has overlaid zero timing on width before checking positioning. An out-of-flow box needs no footprint adjustment and should retain its authored transition.
- evidence: read
- severity: medium
- size: function
- cause: transition suppression precedes the in-flow eligibility check
- confidence: sure

## A show listener can retire the reveal owner before the handoff registers its cleanup
- where: src/react/reveal-focus.ts:106 (revealAndFocus)
- scenario: A lifecycle listener synchronously removes the revealing affordance layer while handling the keyboard show, leaving the shared focus binding and a store-driven renderer mounted. The layer's cleanup runs during `show()`, before `hold(cancel)` records the handoff. The retired layer can still focus a pane that mounts later. Its handoff should end when the layer leaves.
- evidence: read
- severity: medium
- size: function
- cause: owner cleanup is registered after the reentrant show call
- confidence: sure

## A rekeyed rehoming Zone can expose its outgoing record to descendant layout effects
- where: src/react/useNodeBinding.ts:589 (useNodeBinding)
- scenario: Rekey a Zone with `rehome` while a separately rendered JSX pane is still a store child of the old Zone. The old insertion cleanup defers teardown to distinguish retained and deleted panes. The replacement's insertion effect waits for ownership, so a layout effect in the replacement's children can read the old Zone's record or its old configuration before the replacement's own layout effect drains the queue. The replacement's record should be available before descendant layout effects, as on ordinary keyed replacement.
- evidence: read
- severity: medium
- size: design
- cause: deferred replacement registration completes in a parent layout effect
- confidence: sure

## Changing a sibling's inline style can leave fitted logical margins on the wrong edge
- where: src/react/stylesheet-watch.ts:249 (watchComputedStyle)
- scenario: A fitted container declares `marginInlineStart`. Its class matches a rule setting `direction: rtl` only when a sibling matches `[style*="--rtl"]`. Set that custom property imperatively on the sibling without resizing either box or rendering React. The container changes direction but the watcher drops the sibling mutation, so the fitted frame keeps its physical margin on the left instead of moving it to the right.
- evidence: read
- severity: low
- size: function
- cause: off-ancestor inline style mutations are filtered even when selectors depend on them
- confidence: sure

## A visible pane can miss the reveal handoff when a popover changes CSS eligibility
- where: src/react/reveal-focus.ts:235 (revealAndFocus)
- scenario: Reveal a pane whose wrapper remains hidden by CSS until a sibling popover opens, using `.help:popover-open + .pane` to show it. Open the popover programmatically before the handoff expires without moving focus. The popover state changes without a DOM mutation or a transition, and the reveal watcher does not listen for its toggle event, so the now-visible pane never gets the caret.
- evidence: read
- severity: low
- size: line
- cause: popover state changes do not trigger a retry
- confidence: sure

## A pane mounted into a newly attached shadow tree can miss the reveal handoff
- where: src/react/reveal-focus.ts:155 (revealAndFocus)
- scenario: Leave a custom-element host in the reveal scope with no shadow root when the user activates the reveal button. After its asynchronous content loads, have it attach an open shadow root and mount the pane wrapper there, with no accompanying light-DOM or store change. Attaching the shadow root produces no mutation record on the host, and its new descendants are outside every watched tree, so the eligible pane is missed until the timeout.
- evidence: read
- severity: medium
- size: design
- cause: new shadow roots are discovered only when an existing watch triggers
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 9 findings, files read: 13 -->
