## A transaction started by an end listener can merge two undo steps
- where: src/store/core.ts:255 (transact)
- scenario: An app registers an end listener that performs a follow-up transaction, then wires HistoryController to the transaction begin/end pair as documented. The first end listener opens and closes the second transaction before history receives the first end. History counts the second begin as nested and commits both changes in one snapshot. With the history listeners registered first, the same two transactions produce two undo steps.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: reentrant transaction boundary emissions interleave between subscribers
- confidence: sure

## Clearing and restoring an active selection during a move can be missed
- where: src/store/container.ts:105 (stageContainerConfig)
- scenario: A destination stack with show: 'dropped' has activeId A. Its node.moved listener resets the whole config with updateContainerConfig(id, undefined) when a new panel B arrives. The reset removes activeId but does not advance the active-selection write token, so keepsSelection still passes. If the listener's reset is followed by restoring the stack policy without an activeId, the arrival selects B over the listener's reset. An explicit { activeId: undefined } reset suppresses that same arrival.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the selection token tracks patch keys without checking selection changes on config replacement
- confidence: sure

## Switching focus to a pane already on top opens a raise transaction
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: In a container with raise: 'focus', focus A and raise B explicitly so B is already at the top. When focus moves to B, even with no observer changing the order, includePotential opens a raise transaction and the actual raise loop finds nothing to do. Focusing that same top pane with no prior focus emits no transaction. A history subscription on the transaction pair receives an undo step for the first focus-only switch despite the policy test requiring no raise transaction when nothing moves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: potential raises are counted before checking whether order or rank can change
- confidence: sure

## Stack fallback can select a child excluded by the attached host
- where: src/store/fallback.ts:31 (stackFallback)
- scenario: A stack has visible children A, B, C, D in order, with D active and fallback: 'prev'. Its ContainerHost includeChild filter excludes C. Closing D sets activeId to C because the fallback's visible set counts lifecycle-visible children the host excludes. Stack layout cannot find C and displays A. B is the previous displayed tab and should become active. The same mismatch affects the projected selection used to choose focus.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/focus/strategy-visibility.ts, src/store/move/move-nodes.ts
- size: function
- cause: the fallback's candidate set differs from the stack's layout input
- confidence: sure

## A throttled desktop can publish a raise before the positions that keep its windows still
- where: src/store/focus/focus.ts:156 (raiseIn)
- scenario: In a throttled desktop with two implicitly cascaded windows, register a node.reordered listener that calls flushNow before attaching the ContainerHost. Raising the first window stages its new order and the first listener publishes it immediately. Subscribers can read the new order with the old implicit positions. The host's later reorder listener writes the positions that preserve the windows' original coordinates. Those dependent placement records can also publish in a separate stagger wave because the raise does not join them to the container.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/store/core.ts
- size: function
- cause: the raise publishes order independently of its dependent placement writes
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 5 -->
