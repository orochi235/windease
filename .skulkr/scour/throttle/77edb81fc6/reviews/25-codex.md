## A forced flush can publish a cycle before publishing the move that breaks it
- where: src/throttle/publisher/globals.ts:107 (pendingParentsOf)
- scenario: Publish the tree p → a → x → b → y → z → w, with v another child of b and r a separate root. In one notify window, move z from y to v, move b from x to r, then move a from p to w, all in the same clock tick. These are valid moves in truth with disjoint publication groups. Call flushNow. With a registered before b and p before a, the a group sorts first. Walking up from w in the published tree finds z as the first moved ancestor and adds only its group. The forced flush installs a under w and z under v while b still points to x, giving a → w → z → v → b → x → a in the published parent pointers until the b group publishes. A throttle.published listener can observe that cycle. The group must also publish the b move before announcing the result.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: only the first changed published ancestor becomes a dependency
- confidence: sure

## A focus handoff can publish a pane under its old hidden ancestor
- where: src/throttle/publisher/globals.ts:18 (focusLinks)
- scenario: Use notifyMs 10 and stagger batch 1 with 40 ms spacing. Publish A focused in its own visible root, and visible pane P inside visible group G under hidden root H. Register A before H, G and a separate visible root V. In the same clock tick, move G from H to V, then focus P. A's blur gives the focus group priority by registration order. P's direct parent is unchanged, so pendingParentsOf reports no dependency, and focusLinks sees no lifecycle visibility change on G or V. The first wave publishes focusedId P and P's focused machine while getAncestors(P) still leads through G to hidden H. The handoff needs the ancestor move that made P eligible for focus in truth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus dependencies follow only lifecycle changes, omitting ancestor reparenting
- confidence: sure

## A throwing standalone publication callback drops the rest of the group's episode edges
- where: src/throttle/publisher/state.ts:139 (ownBatch)
- scenario: Construct Publisher with the same fallback queue used in src/throttle.test.ts, and supply an onPublished callback that records each ID and throws once on the first ID, as a consumer callback can do. Publish a linked pair whose pending edges were already delivered. publishGroup installs both records and deletes both pending entries before ownBatch invokes the callbacks. The throw aborts the delivery loop, and finally clears the second callback. Catching the error and retrying flushNow cannot restore the missing published edge, leaving a consumer's pending set stuck.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the fallback event queue clears undelivered callbacks after a throw
- confidence: sure

## A throwing standalone pending callback can leave a node withheld indefinitely
- where: src/throttle/publisher/mark.ts:96 (markDirty)
- scenario: Use the standalone Publisher pattern from src/throttle.test.ts with notifyMs 32 and an onPending callback that throws. Add a truth record to an idle publisher, call markDirty, and catch the exception. The dirty entry was inserted before the callback, but schedule is after it, so there is no timer and advancing the clock never publishes the record. A pending callback's failure should leave the already-staged record scheduled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scheduling follows synchronous callback delivery without a finally
- confidence: sure

## Files read

src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 4 findings, files read: 11 -->
