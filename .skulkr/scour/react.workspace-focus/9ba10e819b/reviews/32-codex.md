## useGesture drops interruptibleCommit
- where: src/react/useGesture.ts:29 (useGesture)
- scenario: A React host passes interruptibleCommit: true and calls gesture.cancel from its commit callback during admission. The underlying Gesture treats the commit as noninterruptible, ignores cancellation and ends as a commit. The same options passed directly to Gesture allow cancellation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted option in the forwarding object
- confidence: sure

## A nested container can animate the final sample of its ancestor's seam drag
- where: src/react/useSettle.ts:102 (useSettle)
- scenario: An app derives a nested Container's layout config from the size proposed by its parent's onPlacementChange callback. Release the seam past its last pointermove coordinate so the final placement and the nested config update together with the end of the gesture. The parent snaps to the final size, but publishes resizing=false in the same render. If the nested viewport observer has yet to fire, the nested panes animate the config change while the parent snaps. Final resize suppression should reach both containers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final-paint suppression excluded from the context value
- confidence: likely

## Zooming resolves a logical margin against the wrong writing direction
- where: src/react/useContainerLayout.ts:729 (zoomedScrollFrame)
- scenario: In an LTR scroller, supply a Container with a class that sets direction: rtl, style={{ marginInlineStart: 24 }}, and scrollRef. At scale 1 the authored margin is on the right. At scale 0.5 the hook moves it to the frame, which inherits LTR because it copies direction only from inline style. The margin appears on the left even though the container is still RTL.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame drops the class-resolved writing direction
- confidence: sure

## Registration reconciles props onto an imperative replacement
- where: src/react/useNodeBinding.ts:294 (useNodeBinding, attempt)
- scenario: A host listens for node.registered for a particular Panel ID and replaces the registered record with an imperative node at the same ID, for example when restoring a saved pane. The listener completes its own store operations before registerNode returns. The hook then marks itself mounted and runs the Panel's reconcile callback against the replacement, applying the JSX pane's metadata, hints, placement or lock to a record it does not own. The layout and cleanup paths already check for ownership before touching the record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership assumed across a call that delivers store events
- confidence: sure

## Recreating a parent at the same ID can recover a retained child into the old parent
- where: src/react/useNodeBinding.ts:211 (useNodeBinding)
- scenario: In one commit, replace a Zone with a keyed Zone at the same ID and retarget a separately mounted Panel from that ID to another existing Zone. If the replacement Zone's insertion effect runs before the retained Panel's, it drains the parent waiter using the Panel's prior committed parentId. The Panel registers again under the replacement Zone and clears its retry callback. Its insertion effect then sees the new parentId but has no callback left, so it stays under the old ID. Recovery should place it under the new declaration, as it does when the old ID remains absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recovery completes before retained binding publishes its new parent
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

<!-- done: 5 findings, files read: 8 -->
