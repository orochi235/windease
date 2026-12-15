## React gestures bypass the synchronous undo transaction check
- where: src/react/useGesture.ts:37 (useGesture)
- scenario: A custom seam supplies an async undo.transact wrapper that awaits persistence before invoking its callback. The declared void callback type accepts it. The wrapper drops the promise, so release cancels the still-unapplied gesture and the deferred apply then exits because the gesture has ended. If persistence rejects, the promise can also become an unhandled rejection. The core Gesture checks the transaction wrapper's return value and reports a synchronous-callback error for this input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: void forwarding wrappers discard promises
- confidence: sure

## A descendant-mounted viewport can remain unobserved indefinitely
- where: src/react/useContainerLayout.ts:116 (useElementBinding)
- scenario: A consumer passes useContainerLayout a viewport ref attached by a descendant once its own loading state clears. The hook's first layout effect sees null, so it installs no observer. The descendant mounts the element without rerendering the hook owner, leaving the container without a viewport. The same gap affects a scrollRef supplied by a descendant, so scrolling that element never updates sticky or focus geometry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref acquisition is polled only by owner commits or an existing element observer
- confidence: sure

## A same-commit parent arrange lock can arrive too late to block a pin
- where: src/react/useNodeBinding.ts:310 (useNodeBinding)
- scenario: An existing Zone with two unpinned children receives lock={{ arrange: true }} in the same render that adds a third Panel with pinned={0}. Child layout effects run first, so the new Panel pins itself and changes childOrder before the Zone reconciles its lock. The pin should be skipped until the Zone unlocks, as it is when the lock is already present before the commit.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: design
- cause: child pins reconcile before existing parents apply their declared locks
- confidence: sure

## A non-span inline reorder grip cannot claim touch movement
- where: src/react/styles.css:137 (reorder grip rules)
- scenario: A scrolling list uses reorder: 'handle' with a marked inline strong or i element as its grip. Desktop reordering works, but a finger swipe can scroll the page and cancel the drag because touch-action does not apply to non-replaced inline elements. The stylesheet gives only span grips a display box that makes touch-action effective, while the documented grip accepts any element.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch-action display rule covers only spans
- confidence: sure

## Rehome destroys separately rendered panels that stay mounted
- where: src/react/useNodeBinding.ts:253 (useNodeBinding)
- scenario: Render a temporary Zone with rehome pointing to the main Zone, and render a Panel as its JSX sibling with parentId pointing to the temporary Zone. Remove only the temporary Zone. The panel is still mounted, but the binding treats its declared store parent as proof that its JSX is unmounting, puts it on the destroy-before-rehome list, and waits for the removed parent to return. The surviving panel should move to the main Zone and retain its record.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: declared store parent is used as JSX unmount ownership
- confidence: sure

## A retained JSX panel does not recover when its replacement parent is registered through the store
- where: src/react/useNodeBinding.ts:193 (useNodeBinding)
- scenario: A separately rendered Panel names a JSX Zone with parentId. Remove the Zone, keep the Panel mounted, and later register an imperative container under the same parent ID. The Zone teardown queues the panel's recovery, but the queue is woken only by JSX registration or promotion. The new store container therefore stays empty, even when the Panel renders again, because the binding still marks itself as mounted and skips reconcile when its node is missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent recovery waits only for JSX notifications
- confidence: sure

## Custom resize seams leave settle animation enabled while the pointer is moving
- where: src/react/useSettle.ts:84 (useSettle)
- scenario: Drag a function-form seam such as the CustomSeam story with the default settle duration. The custom renderer dispatches resize updates but receives only an arm callback, so draggingAffordanceId remains null. With the viewport held fixed, children keep easing toward each new placement while the finger is moving. A custom seam needs a way to report its active drag to the same settle and descendant-resize logic as a built-in seam.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/stories/CustomSeam.stories.tsx
- size: design
- cause: only the built-in renderer can report an active seam
- confidence: sure

## Smooth scrollers animate an overflow correction that must happen in the same frame
- where: src/react/useContainerLayout.ts:565 (useOverflowOrigin)
- scenario: A desktop uses scrollRef on an overflow wrapper styled with scroll-behavior: smooth. Drag a window past the left edge. The new layout margin moves the entire desktop immediately, but the scrollLeft assignment uses the scroller's smooth behavior, so the correction trails behind. Further moves can overwrite the pending correction using an intermediate scroll position. The same applies to scrollTop at the top edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: automatic scroll behavior is inherited by programmatic correction
- confidence: sure

## A partial child render can reverse the declared sibling order
- where: src/react/useNodeBinding.ts:282 (useNodeBinding)
- scenario: A Zone renders memoized panels A then B under a custom LayoutScope with a stable value, without an explicit order or sort. The host rerenders the Zone and changes only B's title. The Zone starts a fresh observation pass, B records its ID, and A's memoized render is skipped because its props and consumed contexts are stable. ChildRegistry.snapshot puts the newly observed B before the previously committed A, so the default sort writes B, A to the store even though their JSX positions stayed the same.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: render participation is treated as sibling position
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

<!-- done: 9 findings, files read: 8 -->
