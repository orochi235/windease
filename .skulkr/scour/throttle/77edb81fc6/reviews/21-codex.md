## A focused pane can publish under a destination ancestor that is still hidden
- where: src/throttle/publisher/globals.ts:22 (focusLinks)
- scenario: Publish a focused pane in a visible source and a hidden destination root containing a visible nested container. With notifyMs 10 and lifecycle dwell 300, show the destination root and move the focused pane into the nested container before the notify window closes. The move publishes at 10 ms because its group includes only the pane and the two immediate parents. The root stays hidden for 300 ms, so the published focusedId points into a hidden subtree. The move and the destination visibility need to be projected together.
- evidence: read
- severity: medium
- size: design
- cause: focus dependencies assume unchanged focus IDs imply unchanged ancestry
- confidence: sure

## A wave can publish two moves that together create an ancestry cycle
- where: src/throttle/publisher/globals.ts:104 (pendingParentsOf)
- scenario: Start with a published root R with branches A → a → x → u and B → b → v, plus a separate root T. Use a notify window and stagger batch 1. Mark A dirty with a metadata change first, then move x to T, A to v, and B to u before the window closes. Every move is valid in truth. The last two moves share R and form a structural group, which ranks ahead of x's move. Neither new parent is under its moved node in the old published tree, so neither dependency check waits for x. Publishing the group installs the cycle A → a → x → u → B → b → v → A until a later wave publishes x's move. A published ancestry walk in that interval can hang.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: cycle dependencies evaluated against the old tree one record at a time
- confidence: sure

## An overflowed move can publish before its stagger interval elapses
- where: src/throttle/publisher/flush.ts:411 (scheduleNextWave)
- scenario: Use notifyMs 10, lifecycle dwell 100, and stagger batch 1 at 40 ms. Two panes start dwelling together at t=0. Edit metadata on the second pane's source and destination containers at t=95 so both are already pending with notify deadlines of t=105. At t=100 the first pane takes the only slot. Its throttle.published listener moves the second pane, merging three entries already in the wave snapshot. The second pane was ready and missed the wave budget, but the merged group's t=105 deadline causes the scheduler to drop its stagger delay. The move publishes at t=105, five milliseconds after the previous wave, instead of waiting until t=140.
- evidence: read
- severity: low
- size: function
- cause: overflow is recomputed from the merged group's deadline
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
<!-- done: 3 findings, files read: 11 -->
