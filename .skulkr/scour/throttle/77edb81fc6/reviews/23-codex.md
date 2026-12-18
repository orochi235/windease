## A structural wave can install two moves that jointly create a published ancestry cycle
- where: src/throttle/publisher/globals.ts:85 (pendingParentsOf)
- scenario: Start with roots P, Q, R and published chains B → U → V → A → P and D → C → Q, where arrows point to parents. A also owns child X. Within one notify window, dirty A first with a metadata edit, move U to R, move A to D, move C to B, and move X from A to C. Use distinct clock ticks within that window and stagger batch 1. All moves are legal in truth. The moves of A, C and X share a group through A and C, but U's move is in a separate group with V and R. The older group can publish first: walking the old ancestry from D never reaches A, and walking it from B never reaches C. Installing both new edges together creates A → D → C → B → U → V → A until U's later wave. A publication listener walking ancestors can hang, and a focus handoff involving that trail can also hang the publisher. The wave must account for the membership edges it installs together.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: cycle check walks only pre-wave ancestry
- confidence: sure

## A focus handoff can publish before the move that makes its target visible
- where: src/throttle/publisher/globals.ts:18 (focusLinks)
- scenario: Publish visible root R and hidden root H, with a visible container G under H and a visible focusable pane B under G. Start with no focus, a 20 ms notify window and stagger batch 1. At distinct times within one window, edit B's metadata, move G to R, then focus B. Focus succeeds in truth because B now has visible ancestors. The first wave can publish B and set focusedId to B while published G still belongs to H. The focus dependency walk sees G and R in truth, but ignores G's pending membership change because G's own visibility is unchanged. B's direct parent is also unchanged, so the parent dependency check cannot catch it. Focus should wait until that move makes B visible in the published tree.
- evidence: read
- severity: medium
- size: function
- cause: focus dependencies ignore changes to ancestor membership
- confidence: sure

## Destroying a mounted ancestor can publish while its descendant still holds focus
- where: src/throttle/publisher/globals.ts:30 (focusLinks)
- scenario: Register a root container and leave it mounted. Show its focusable child, focus the child while the root is mounted, and flush. Configure notifyMs 10 and focus dwell 100 with no lifecycle dwell. Send 'destroy' to the root's registered lifecycle machine. Store truth clears focus, but the root's destroyed state publishes at 10 ms while the child and focusedId still report the old focus until 100 ms. Both mounted and destroyed fail the 'visible' comparison, so the root is left out of the focus handoff. A destroyed ancestor disqualifies focus while a mounted ancestor permits it, so the two changes must publish together.
- evidence: read
- severity: medium
- size: line
- cause: visibility comparison misses mounted-to-destroyed focus eligibility change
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
