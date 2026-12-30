## A stack can publish its new selection before the only visible tab is ready
- where: src/throttle/publisher/globals.ts:90 (chosenLinks)
- scenario: In an unfocused two-tab stack with lifecycle dwell, publish A visible and B hidden. In one transaction, hide A, show B, and set the stack's activeId to B. In truth the stack draws B and A is hidden. The chosen-child lookup requires an unplaced alternative, so this switch gets no publication link. The parent can publish its new selection at the notify deadline while B is still hidden in the published view, and with stagger the old tab can disappear in a wave before B arrives. The stack's new selection and its withheld tab should publish together.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: a hidden old tab does not count as an unplaced alternative
- confidence: sure

## A visible floating pane can miss the wave that selects it as a tab
- where: src/throttle/publisher/globals.ts:88 (chosenLinks)
- scenario: Use floatingStrategy(stackStrategy) with A and C tiled, A active, and visible B floating with a usable size. With stagger batch 1, update the inner stack selection to B and clear B's floating placement in one transaction. The older parent record can publish first. The published B is still floating and is excluded from the stack, which falls back to A until B's placement publishes in a later wave. Selection and the record that lets the selected pane enter the stack should publish together.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/showing.ts
- size: function
- cause: published lifecycle and parent are treated as proof of layout eligibility
- confidence: sure

## Resizing a host can leave getPending reporting an obsolete linked dwell
- where: src/throttle/publisher/globals.ts:54 (publicationLinks)
- scenario: Mount a container with a strategy that draws its configured tab in a wide viewport and falls back to A in a narrow viewport. At wide size, select a newly shown B whose lifecycle dwell is still running, and query getPending on the parent to cache the link. Resize the host to narrow without writing to the store. getPending still reports B's dwell as part of the parent's eligibleAt even though the next flush recomputes the layout links and can publish the parent independently.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/throttle/publisher/state.ts
- size: function
- cause: layout dependency cache only tracks store writes and publisher marks
- confidence: sure

## A stack can switch away from a hidden tab before publishing its blur
- where: src/throttle/publisher/globals.ts:105 (switches)
- scenario: Publish a stack with focused A in front and visible B behind it. With focus dwell enabled, blur A, hide it, and select B in one transaction. A is still visible and focused in published records during the dwell. The parent is left out of the handoff because drawsChild returns undefined for hidden A in truth, so the parent's new selection can publish immediately and draw B while published focus still points to A. The selection and the blur should publish together.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: hidden layout children are treated as unknown during a focus switch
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
