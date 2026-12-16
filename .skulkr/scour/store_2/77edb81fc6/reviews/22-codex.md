## A release listener can lock a move before it lands, but the move still commits
- where: src/store/move/move-node.ts:92 (moveOne), src/store/move/move-nodes.ts:93 (moveNodes)
- scenario: A host listens for the transit transition to releasing and sets the destination's accept lock, for example when an editor starts a modal operation. Both move APIs had checked the lock before notifying that listener. They validate the destination's capability and lifecycle after release, then insert into the now-locked container. The move should be refused and the transit machines settled without changing either parent.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: post-release validation omits lock checks
- confidence: sure

## Canceling a stack tab during registration loses the previous selection
- where: src/store/lifecycle.ts:152 (announceRegistration), src/store/lifecycle.ts:362 (unregisterSubtree)
- scenario: A populated stack has visible tabs A and B, activeId B, show: 'dropped', and fallback: 'prev'. Register a mounted tab C in a later task. A node.registered listener rejects C and immediately unregisters it before showNode runs. Registration already installed C as activeId, but unregister's fallback skips a departure that was never visible. The stack keeps the nonexistent C as activeId and displays A, even though B was selected and C never became visible.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/store/move/settle.ts
- size: function
- cause: pre-show activation discards the previous selection before the registration can be canceled
- confidence: sure

## Cross-parent arrival overwrites a tab selection made by a claiming listener
- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:200 (moveNodes)
- scenario: A visible pane moves into a stack with show: 'dropped'. A transit claiming listener calls setActiveChild on the destination to keep its current tab visible. The move records its selection baseline after that callback, then activates the arriving pane. The same explicit selection in a node.moved listener survives. The selection guard should cover claiming, when the pane already belongs to the destination.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: selection baseline captured after claiming notifications
- confidence: sure

## Failed automatic unsplit can throw after the requested unregister has already removed its pane
- where: src/store/lifecycle.ts:232 (unregisterNode)
- scenario: An autoUnsplit group has two panes. Unregister one pane, causing its survivor to be promoted. A listener for the survivor's releasing transit directly destroys the grandparent through its lifecycle machine. The promotion rejects the destroyed destination and coalescing propagates that error. The outer unregister reports a failure even though the requested pane has already been destroyed and removed. Automatic coalescing needs to handle the refused promotion as part of completing the original removal.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: automatic coalescence propagates a stale destination rejection after removal
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts

<!-- done: 4 findings, files read: 7 -->
