## A wrapper destroyed by its visible transition listener survives a failed split or stack
- where: src/store/wrap.ts:388 (splitInto), src/store/wrap.ts:227 (stackNodes)
- scenario: A `node.transitioned` listener sends `destroy` to the new wrapper's lifecycle when it first becomes visible, using the same public machine API as the existing registration-rejection test. Registration's survival check has already run. The build proceeds to reorder the destroyed wrapper and can transfer the parent's selection or apply strict floors before the first move refuses its destroyed destination. The operation throws with a destroyed wrapper still in the parent's order. It should reject and clean up the provisional wrapper before touching either pane or transferring its slot.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: wrapper survival checked before visibility observers run
- confidence: sure

## A new stack silently discards the caller's selected tab
- where: src/store/wrap.ts:211 (stackNodes)
- scenario: Two visible panes A and B share a strip. Call `stackNodes(A, B, { id: S, config: { activeId: A } })` to show A in the new stack. The new order starts with B and the options destructuring removes `activeId`, so the stack shows B by default. The declared config should select A.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: activeId omitted when seeding new stack config
- confidence: sure

## Recomputing a floating slot can throw after the wrapper is registered
- where: src/store/wrap.ts:246 (stackNodes), src/store/wrap.ts:441 (splitInto)
- scenario: A custom floating strategy's `replace` hook succeeds for the state read during planning. A `node.registered` handler updates the floating parent's state when the new wrapper registers. For example, it removes the incumbent's old position, and the hook throws when asked to replace that missing position. The prepared replacement re-runs the hook against the new state, after the wrapper was registered and potentially reordered and selected. The transaction ends with the wrapper and its slot changes still present, while the panes remain outside it. The hook failure should be handled without leaving a partial wrap.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: uncaught post-registration float hook replay
- confidence: sure

## A strict split can accept panes that cannot fit after wrapper callbacks
- where: src/store/wrap.ts:381 (splitInto)
- scenario: Strictly split two visible panes whose width floors are 50px each into 120px with no gaps. A `node.registered` listener for the new strip writes a 100px width floor to one pane. The preflight passed with the old hints, and `splitInto` completes with floors totaling 150px. A strict split should refuse before committing the pane moves when the current floors cannot fit.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: strict fit becomes stale across provisional registration
- confidence: sure

## A nested tick can recursively evaluate the easing callback already on the stack
- where: src/store/turn.ts:82 (tick)
- scenario: A host's custom easing callback drives another pending animation by calling the same store's `tick` with the current frame time. Once the turn has positive elapsed time, the nested tick reaches that same pending turn and invokes the easing callback again with the same progress. The generation check runs only after the recursion. The eventual stack overflow is caught as a failed easing callback and the turn can stop at its prior angle. A nested tick should avoid evaluating an easing callback already in progress.
- evidence: read
- severity: low
- fix: src/store/turn.ts, src/store/core.ts
- size: function
- cause: no in-progress guard around easing evaluation
- confidence: sure

## A strict split loses the measured width of the slot it replaces
- where: src/store/wrap.ts:386 (splitInto)
- scenario: A hint-sized outer strip contains a content-sized target with no preferred width. The host measures it at 500px and passes that width in both the strict slot size and `strict.naturalSizes`. Two 220px panes fit the admission check. The replacement is a new ID with no measurement, and its hints have no preferred width because `splitInto` omits the strict options when deriving replacement hints. Until the wrapper acquires its own measurement, the outer strip can allocate it zero width under `fill: false`, invalidating the slot the split checked. The wrapper should carry the target's measured preferred width, as the corresponding `split` wrap does.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: strict measurement omitted when deriving replacement hints
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
