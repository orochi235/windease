## A wrapper destroyed by its show observer is left registered after the wrap throws
- where: src/store/wrap.ts:442 (splitInto), src/store/wrap.ts:247 (stackNodes)
- scenario: A `node.transitioned` listener rejects the newly visible wrapper by sending `destroy` to its truth lifecycle. Direct machine destruction is supported and leaves its record registered. The wrapper passed its registration check before `showNode` fired the listener. The next pane move throws `move-destroyed-parent`, leaving the destroyed group in the original parent's child order. The wrap should reject and remove the provisional group before it changes the slot or moves panes.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: wrapper lifetime checked before the last synchronous registration callback
- confidence: sure

## Replacing a floating slot can throw after the wrapper has been inserted
- where: src/store/wrap.ts:441 (splitInto), src/store/wrap.ts:246 (stackNodes)
- scenario: A custom floating strategy with `float.replace` handles a pane wrap. A `node.registered` listener updates the floating parent's state when the wrapper arrives. `prepareFloatWrap` had already computed a replacement against the prior state. `replaceSlot` now calls the strategy again against the updated state, and a strategy that rejects the changed state throws. The wrapper is already registered and reordered, and a strict split can already have changed pane hints. The operation should reject before leaving any of those writes behind.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: fallible strategy recomputation after structural writes
- confidence: sure

## Inheriting a clamped tail pin can reverse surviving pinned siblings
- where: src/store/wrap.ts:637 (restoreWrappedSlot)
- scenario: A row has `[source, A, B, C, D, target]`, with A, C, D, and target pinned at 1, 3, 4, and 5. Stack source onto target in a new wrapper. The wrapper inherits the target pin clamped to 4. The restore releases D's conflicting pin while holding C at 3, so D is placed before C and then pinned there. The surviving pins should retain their relative order, with C and D shifting left to make room for the inherited tail pin.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: pin collision resolved by treating the displaced sibling as unpinned
- confidence: sure

## Splitting the default active pinned tab switches the outer stack to its neighbor
- where: src/store/wrap.ts:531 (transferWrappedSelection)
- scenario: A stack has visible tabs `[A, B]`, A pinned at 0, no `activeId`, and `fallback: 'next'`. Split an external pane onto A. The replacement is appended provisionally because A still holds its pin. Selection transfer sees no explicit `activeId`, so when A moves out, departure fallback selects B. The replacement eventually inherits A's slot but B stays active. The outer stack should show the replacement for its selected tab, as it does when A was selected explicitly.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: selection transfer ignores the strategy's default active tab
- confidence: sure

## A floating wrap writes old strategy state after the parent changes strategies
- where: src/store/wrap.ts:441 (splitInto), src/store/wrap.ts:246 (stackNodes)
- scenario: Wrap a floating pane in a parent whose floating strategy is still using its implicit initial state. A wrapper registration listener switches the parent to `strip`, which clears persisted strategy state. The float replacement prepared before registration reads `undefined` before and after the switch, treats the state as unchanged, and installs floating position state on the strip. A strategy switch should leave the new strategy with its own state and should invalidate pending slot writes from the old strategy.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: prepared float slot write checks state identity without checking strategy identity
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 5 findings, files read: 3 -->
