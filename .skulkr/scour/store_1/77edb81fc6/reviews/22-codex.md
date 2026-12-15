## A pin-clear listener can leave the pinning policy event out of order
- where: src/store/container.ts:247 (setAllowsPinning)
- scenario: Turn pinning off on a container with a pinned child, and have a node.pinnedChanged listener turn pinning back on once. A container.allowsPinningChanged listener receives false → true without ever receiving true → false. The outer call clears the pin and applies false before the nested call, so both policy changes occurred.
- evidence: read
- severity: low
- fix:
- size: function
- cause: policy event delayed past reentrant pin notifications
- confidence: sure

## Focus can fail to raise an ancestor that was reordered by the blur listener
- where: src/store/focus/focus.ts:32 (focusNode)
- scenario: In a desktop with raise: 'focus', focus A and then explicitly raise B. A's blur listener raises A again. Calling focusNode(B) focuses B but leaves it behind A because pendingRaises found nothing before the blur. The desktop should bring B to the front when it takes focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raise candidates computed before synchronous focus callbacks
- confidence: sure

## A fallback listener can reactivate the tab being unregistered
- where: src/store/lifecycle.ts:243 (unregisterSubtree)
- scenario: A stack has visible tabs [X, Y, A, B], active A and fallback: 'next'. Unregister A. The fallback selects B and a config listener immediately hides B. B's fallback still sees A as a visible child and selects it. Unregister then removes A without another fallback, leaving activeId pointing at A and displaying X instead of the nearest remaining tab Y.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: fallback candidates include a visible tab already marked for destruction
- confidence: sure

## Batch moves use source indices from before release observers reorder the source
- where: src/store/move/move-nodes.ts:85 (moveNodes)
- scenario: Move [A, B] from one source ordered [A, B, C]. A releasing listener uses setChildOrder to change the source to [B, C, A]. The batch still lands [A, B] and reports A from index 0 and B from index 1. The source order when they leave is B before A, with indices 0 and 2 respectively. The single-node move already reads the source after release observers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source order captured before transit callbacks
- confidence: sure

## A move reports a destination index that its placement listener already changed
- where: src/store/move/move-node.ts:116 (moveOne)
- scenario: Move a celled grid child into a container with one child, appending it. Clearing its old cell emits node.placementChanged. A listener uses setChildOrder to put the arriving child first. The subsequent node.moved event still reports toIndex 1 while the child is at index 0, so a consumer tracking slots processes a move to the wrong destination index.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: destination indices captured before placement observers
- confidence: sure

## A nested reorder can be followed by stale events from the outer setChildOrder
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Change [A, B, C] to [B, C, A]. In the first node.reordered listener, use setChildOrder to restore [A, B, C] once. The nested operation reports the restoration, then the outer loop reports C at index 1 and A at index 2 even though the restore has already put C at 2 and A at 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder notification loop keeps dispatching a superseded order
- confidence: sure

## Moving a hidden tab into a stack can switch away from its visible active tab
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: A stack with show: 'dropped' currently shows its second visible tab B. Move an already hidden tab H into that stack. The move assigns activeId to H, which is absent from the stack's layout items, so the stack instead shows its first tab A. Registration already skips activation for a hidden arrival. A hidden move should preserve B as well, and a batch should choose its first eligible arrival.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: move arrival selection ignores lifecycle visibility
- confidence: sure

## Strategy swaps can omit the state-clear event when a listener initializes the new strategy
- where: src/store/container.ts:120 (setStrategy)
- scenario: A strip with saved state S is switched to another strategy. A container.strategyChanged listener calls setContainerState with defaults T. A listener maintaining a copy from container.stateChanged sees undefined → T even though its last state was S. The actual S → undefined transition never arrives because the outer call suppresses it after observing T.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state-clear notification dispatched after reentrant strategy observers
- confidence: sure

## Focus succession can give up while a usable sibling remains
- where: src/store/focus/succession.ts:65 (succeedFocus)
- scenario: A, B and C are visible focusable siblings, A has focus, and the store uses its built-in successor. Hide A. The store chooses B, but A's blur listener also hides B. The store detects that B is no longer eligible and emits focus.successor with to: null, even though C is still visible and eligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidated successor candidate is discarded without selecting again
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 9 findings, files read: 10 -->
