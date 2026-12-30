## A stack can publish its selection before its only visible tab is ready
- where: src/throttle/publisher/globals.ts:90 (chosenLinks)
- scenario: Publish a stack ordered A, C, B with C selected, A visible, B hidden, and no focus. In one transaction, hide A and C, show B, and select B. With a 10 ms notification window and 100 ms lifecycle dwell, B is the only visible tab in truth, so the layout reports no competing unplaced tab and chosenChild returns undefined. The stack publishes its B selection at 10 ms and briefly draws A, its first published visible tab. It should keep drawing C until B can publish with the selection.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: selection detection requires a competing visible child in truth
- confidence: sure

## A page can publish before the placement change that puts its selected tab on that page
- where: src/throttle/publisher/globals.ts:88 (chosenLinks)
- scenario: In an assigned pager wrapping a stack, publish B on page 0, with A and C on page 1 and no focus. Hide and show B in separate operations within the same notify window to start a lifecycle dwell, assign B to page 1, then switch the pager to page 1 with B selected. In truth the stack chooses B. The link check skips B because its old record is visible and has the same parent. The pager publishes first and falls back to A or C until B's page assignment publishes. The pager and its selected tab should publish together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visible membership is treated as sufficient for selection
- confidence: sure

## Resizing a host can leave getPending reporting an obsolete deadline
- where: src/throttle/publisher/globals.ts:54 (publicationLinks)
- scenario: Attach a ContainerHost with a responsive layout strategy that draws both children at 600 px and only its selected child at 300 px. With 100 ms lifecycle dwell and a 10 ms notification window, show a hidden child and select it in a parent config update. Read the parent's getPending at 600 px to cache its unlinked deadline. Resize to 300 px via setViewport and read again before the first flush. The parent still reports its own deadline, although the narrow layout now chooses the withheld child and the flush recomputes the links and waits for the child's 100 ms dwell.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/throttle/publisher/state.ts
- size: design
- cause: layout dependency cache tracks store writes but misses host inputs
- confidence: sure

## Switching a focused flow container to a stack can hide the published focus owner
- where: src/throttle/publisher/globals.ts:105 (switches)
- scenario: Publish a flow container with two visible panes A and B and focus on A. In one transaction set its render hint to placed, select B in its stack config, and focus B. With a 10 ms notification window and 100 ms focus dwell, the published flow view answers undefined for both panes in drawsChild. Neither comparison links the container to the focus handoff. The container publishes at 10 ms and stops drawing A, while published.focusedId still names A until 100 ms. The container should publish with the focus handoff.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: visible flow children have no drawing classification in the handoff test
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
