## A zoomed scroller consumes its origin correction before its frame grows
- where: src/react/useContainerLayout.ts:676 (zoomedScrollFrame)
- scenario: At 50% scale, a desktop starts with its clipped frame exactly filling a scroll wrapper. Move a window 100 layout pixels left of the origin. The box immediately gets a 50px left margin, but the frame still uses the last measured margin of 0. The origin effect tries to scroll 50px against the old range and the browser clamps it to 0. The measurement render expands the frame but has no margin delta left to compensate, so every other window jumps right by 50px.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: frame extent and origin correction use different revisions of the margin
- confidence: sure

## A scroll wrapper attached by a descendant can miss its binding
- where: src/react/useContainerLayout.ts:163 (useElementBinding)
- scenario: A dashboard passes the same scrollRef to a Container and to a wrapper around it. The wrapper gates attaching the ref on local readiness state, then attaches it to its existing div while rendering the same Container children. The Container can bail out of that commit. The initial null ref left no observer to discover the attachment, so viewport measurement and scroll tracking remain disconnected until an unrelated Container commit. The public scrollRef accepts only a ref object, so passing an element from a state-setting callback ref is unavailable on this path.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: a null ref leaves no signal for a descendant-only attachment
- confidence: sure

## Nested rehome loses panes whose JSX stays mounted elsewhere
- where: src/react/useNodeBinding.ts:372 (useNodeBinding)
- scenario: Render an outer Zone containing an inner Zone with rehome pointing at a surviving destination. Render an editor Panel as a React sibling of the outer Zone, explicitly parented to the inner Zone. Remove only the outer Zone. The nested rehome marks the editor as owned because it has any JSX owner and excludes it from the move. The cascade destroys it and recovery waits for its deleted explicit parent. Removing the inner Zone directly would rehome that same surviving editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested teardown confuses any JSX owner with ownership by the departing JSX subtree
- confidence: sure

## Cross-branch replacement leaves a matching descendant waiting on its removed owner
- where: src/react/useNodeBinding.ts:331 (useNodeBinding)
- scenario: Extend the supported sibling-branch ID handoff to move a Zone with a Panel, keeping both explicit IDs and mounting the replacement in the earlier branch. The new Panel waits on the old Panel's owner. The old Zone's insertion cleanup cascades through the old Panel before its own insertion cleanup runs. The old Panel then returns because its node is gone and never wakes the owner waiter. By layout the Zone can have transferred successfully while the new Panel throws the duplicate-owner error even though its old store record is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade removal bypasses notification for descendant owner waiters
- confidence: sure

## A zoomed flex item can clip panes that the scroller should expose
- where: src/react/useContainerLayout.ts:689 (zoomedScrollFrame)
- scenario: Put a fixed 600px Container at half scale next to a 100px nonshrinking toolbar in a 300px-wide flex scroll wrapper. The frame requests 300px but has default flex shrink and only an absolutely positioned child, so it can shrink to 200px. Its overflow clip then cuts off the last 100 screen pixels of panes. The scroller sees only the shrunk item and cannot reach the clipped panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the clipping frame's requested footprint can shrink in flex layout
- confidence: sure

## A simultaneous RTL resize and origin shift uses the new width for the old range
- where: src/react/useContainerLayout.ts:838 (useOverflowOrigin)
- scenario: An RTL desktop scroller has scrollWidth 600, clientWidth 300 and scrollLeft -100. One commit widens the scroller by 50px and adds a 50px generated left margin, taking scrollWidth to 650. The previous and current scroll ranges are each 300px. The physical correction should give -50, but the hook computes the prior range as 600 minus the new clientWidth of 350 and leaves scrollLeft at -100. The same issue affects the vertical axis in reverse writing modes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior scroll extent is paired with current client size
- confidence: sure

## Abandoned descendant renders accumulate IDs in the parent child registry
- where: src/react/useNodeBinding.ts:407 (useNodeBinding)
- scenario: A mounted Zone contains a local-state search component with a Suspense boundary that renders keyed result Panels before a later result suspends. As searches change, abandoned result renders call observe on the same parent registry. Those Panels never run the effect that registers cleanup, and if only the descendant search updates while pending the stable parent never resets its observations. The Set retains each speculative ID and later reconciliation scans them.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx
- size: design
- cause: render-time registry entries have no cleanup on abandoned renders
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

<!-- done: 7 findings, files read: 8 -->
