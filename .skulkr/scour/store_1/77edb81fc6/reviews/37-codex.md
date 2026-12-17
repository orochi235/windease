## A transaction in a machine subscriber can report a focus blur before its focus
- where: src/store/core.ts:238 (transact)
- scenario: A is focused. A's focus machine subscriber calls store.transact(() => store.blurAll()) when A blurs. Send 'focus' directly to B's focus machine. B's focus transition queues before adoption blurs A, but the transaction opened from A's subscriber reaches B's blur with the earlier queue temporarily detached. Store listeners see B focused → blurred and then B blurred → focused, even though B ends blurred.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: a transaction detaches an undrained focus queue
- confidence: sure

## Starting a transaction from an end listener merges two history steps
- where: src/store/core.ts:255 (transact)
- scenario: Register a transaction.end listener that starts a second labelled transaction after the first, then attach HistoryController using the documented begin/end wiring. Make the first transaction change a title and the second change a placement. History receives begin(first), begin(second), end(second), end(first), commits only the final state, and one undo reverses both changes. The intermediate snapshot should be available as its own history step.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transaction depth clears before end reaches all observers
- confidence: sure

## Focusing an already topmost pane opens a raise transaction
- where: src/store/focus/focus.ts:42 (focusNode)
- scenario: In a placed container with raise: 'focus', focus A, then raise B explicitly so B is already last. Call focusNode(B). The includePotential preflight opens a 'raise' transaction because A is focused, although the second pass produces no reorder. The documented history wiring can record a focus-only activation as a raise undo step. The same call with no previous focus opens no transaction.
- evidence: read
- severity: low
- fix:
- size: design
- cause: potential raises trigger transaction boundaries before an actual raise is known
- confidence: sure

## Clearing stack config during a move loses the explicit tab reset
- where: src/store/container.ts:105 (stageContainerConfig)
- scenario: A stack has tabs A and B with B selected. Call stackNodes(C, B, ...) to drop C onto that existing stack. A node.moved listener for C calls updateContainerConfig(stack, null) to reset the options and return to the default first tab A. The null replacement clears activeId but does not advance the selection write token. The forced stack arrival then writes activeId: C. A listener that clears the same selection with { activeId: undefined } keeps its choice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selection write tracking only checks keys in object patches
- confidence: sure

## A queued registration can be mistaken for synchronous stack construction
- where: src/store/container.ts:142 (markPopulating)
- scenario: Queue a microtask to register and show tab B. In the current synchronous task, register a stack with show: 'dropped' and activeId: A, then register and show A. The stack's population cleanup is queued behind B's callback. B arrives after synchronous initial construction, but the population set is still present, so the drop policy leaves A selected.
- evidence: read
- severity: low
- fix:
- size: design
- cause: queued cleanup can run after an already queued registration
- confidence: sure

## Files read
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 5 -->
