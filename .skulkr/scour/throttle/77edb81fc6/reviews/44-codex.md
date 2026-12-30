## Switching an assigned page can publish before the pane assigned to it
- where: src/throttle/publisher/globals.ts:88 (chosenLinks)
- scenario: Publish an assigned pager on page 0 with A on page 0 and visible B on page 2. With a 100 ms lifecycle dwell and a 10 ms notify window, hide and show B in separate commits, patch its placement to page 1, and switch the pager to page 1 in that same window. Truth draws only B. The link check skips B because its published lifecycle is already visible and its parent is the same. The pager can publish at 10 ms while B still has its old page assignment, leaving the selected page empty until B publishes. The pager and its withheld chosen child should publish together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle visibility used in place of layout eligibility
- confidence: sure

## Pending deadlines can still describe the child chosen before a resize
- where: src/throttle/publisher/globals.ts:49 (publicationLinks)
- scenario: A mounted container uses a responsive strategy that draws only B when narrow and only A when wide. A is already published, B has just been shown and has 100 ms of lifecycle dwell, and the container has a pending config edit with no dwell. Read getPending for the container while narrow, then set a wide viewport through ContainerHost and read it again before the 10 ms notify timer fires. The second read still reports B's 100 ms gate, even though A is already published and the timer can publish the container at 10 ms. A resize changes the layout's answer without changing any of the cache keys.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts
- size: function
- cause: publication link cache ignores layout inputs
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

<!-- done: 2 findings, files read: 11 -->
