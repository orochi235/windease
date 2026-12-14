## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:39 (childRectsForContainer)
- scenario: The default React drop-target wiring measures a Container by calling a core helper that queries its descendants and reads their bounding rectangles. The repository requires those reads to live in React or a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/index.ts, src/react/index.ts
- size: function
- cause: measurement helper shares the core arithmetic module
- confidence: sure

## A controlled drag-out shifts a surviving pin away from its held slot
- where: src/dnd/controlledOrder.ts:48 (commitControlled)
- scenario: The controlled source has order [A, P, B, C] with P pinned at index 1. Drag A to another zone. The source callback receives [P, B, C], moving P to index 0. An ordinary move runs settle and keeps P at the still-available index 1, yielding [B, P, C]. The controlled callback promises the order the same drop would have produced.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: source order filters out the moved pane without restoring surviving pins
- confidence: sure

## A touch drag can lose its scroll guard when child chrome stops event propagation
- where: src/dnd/touchHold-dom.ts:23 (retainTouchMoveGuard)
- scenario: A hold-enabled drag handle sits inside application chrome whose touchmove handler stops propagation to isolate its gesture from an ancestor. After the hold arms, the matching touchmove stops before reaching the window bubble listener, so it never calls preventDefault and the browser can scroll and cancel the drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll prevention relies on touchmove reaching the window bubble phase
- confidence: sure

## A split with drop.wrap can put the wrapper in the old source container
- where: src/dnd/structuralDrop.ts:82 (wrapInPlace)
- scenario: Enable store throttling and split-drag P from a separate zone onto a pane in a target with drop.wrap. splitInto moves P in truth immediately, but the published P still names the source zone inside the same transaction. wrapInPlace registers and reorders the wrapper in the old zone, then moves P back into it. If the original P was the only child of an auto-pruning container, the stale parent has already been removed in truth and registration throws, leaving a split without the requested wrapper.
- evidence: read
- severity: high
- fix:
- size: function
- cause: post-split mutation reads published membership and order
- confidence: sure

## The drag engine can stack or split an already-covered pane
- where: src/dnd/dropIntent.ts:59 (resolveDropIntent)
- scenario: In an overlapping desktop layout with two offset windows, enable stackOnDrop and aim at the center of the visible upper window where it overlaps the lower one. The first matching rectangle in child order can be the covered window, so the resolver stacks onto the lower window. The visible top window under the pointer should own the band.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: rectangle selection ignores paint order
- confidence: sure

## A seam can map to the wrong child when paint order differs from store order
- where: src/dnd/seamIndex.ts:73 (visibleSeamOf)
- scenario: A host keeps DOM order [A, B, C] after a raise changes childOrder to [B, C, A], as Container does under raise. A drop intent asks for the seam just before drawn B at index 1. Since all three children are visible, visibleSeamOf returns 1 and commits the insertion before C. It should map the seam by its B anchor to index 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal list lengths are treated as equal list order
- confidence: sure

## A former stack keeps tearing and docking panes after it changes strategy
- where: src/dnd/DragEngine/tree.ts:35 (tearStrategyFor), src/dnd/DragEngine/tree.ts:50 (dockingFromFor)
- scenario: Switch a tear-enabled stack inside a desktop to a strip with store.setStrategy. The store retains its config. A drag from the new strip to the desktop still tears and rewrites the pane's size and position. A drag in the reverse direction still uses dockNode and can clear the floating placement and restore the old size. Both behaviors are documented for stacks and should stop when the container stops being a stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tear and dock eligibility inspect the config flag without checking the strategy
- confidence: sure

## Changing a stack's strategy during a drag can apply the wrong wrap rules at release
- where: src/dnd/DragEngine/tree.ts:67 (wraps)
- scenario: With throttling enabled, a headless host changes the onto-pane's parent from strip to stack before releasing a drag with a stack intent. The onto-pane has lock.move. The store could add the dragged pane to the existing stack without moving the onto-pane, but wraps reads the unpublished old strip strategy and checkIntent refuses the drop as if it had to move the locked pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release-time wrap classification reads the published strategy
- confidence: sure

## A ceded split can use the pane or band from before auto-scroll
- where: src/dnd/DragEngine/targets.ts:103 (candidateFor)
- scenario: A cursor held at a scroll edge is over the body of a stack that cedes to a parent split. A scroll step moves the stack far enough that the cursor is now in the center band or over a neighboring pane. The engine samples ordinary intents after scrolling, but candidateFor uses the already-resolved ceded split, so the preview for that frame still splits the old pane or edge. With the default synchronous scheduler the outer sample can even overwrite the fresh hover already produced by the scroll step, leaving the stale preview until the next move or release.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: ceded intent is resolved before scrolling and reused afterward
- confidence: sure

## DragEngineOptions promises an axis override that split drops ignore
- where: src/dnd/DragEngine/types.ts:147 (DragEngineOptions)
- scenario: A headless host passes splitConfig: { axis: 'x' } to override the default according to the option's description, then drops with a y-axis split intent. Store.splitInto deliberately sets the intent axis after spreading config, so the new strip is vertical. The option documentation should match the tested rule that the intent controls axis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public option comment reverses axis precedence
- confidence: sure

## A staggered publish can hang a drag while walking the parent chain
- where: src/dnd/DragEngine/tree.ts:13 (isWithin)
- scenario: A contains B. With one-node stagger waves, dirty A first with a metadata change, move B to the root zone, and move A into B before the next wave. Truth remains acyclic. After A is published but before B is published, the published parent chain is A → B → A. Hover a registered target A while dragging an unrelated pane X. The cycle check looks for X and loops forever, preventing subsequent waves and freezing the gesture.
- evidence: read
- severity: high
- fix:
- size: line
- cause: unbounded parent walk through independently published records
- confidence: sure

## Insertion into the documented CSS grid ignores which row the cursor is over
- where: src/dnd/insertionIndex.ts:23 (insertionIndexByMidpoint)
- scenario: Use the README's flow zone with a two-column CSS grid and children A, B, C, D arranged in row order. Drag a pane from another zone to the left half of D, in the second row. Axis inference picks x, and the scan sees B's midpoint at the same x as D's first, returning index 1 before B instead of index 3 before D.
- evidence: read
- severity: medium
- fix: src/dnd/dropIntent.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: a one-dimensional midpoint scan is used for wrapped layouts
- confidence: sure

## A controlled order callback can be sent to the source's previous parent
- where: src/dnd/controlledOrder.ts:40 (commitControlled)
- scenario: Use a throttled store and control source zone A. While a pane is being dragged, host code moves it imperatively to uncontrolled B. Release over uncontrolled C before publication. Acceptance reads the current source parent B, but commitControlled reads A and invokes A's callback, suppressing the normal move from B to C. The old source no longer owns the gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controlled ownership is decided from published membership
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 13 findings, files read: 14 -->
