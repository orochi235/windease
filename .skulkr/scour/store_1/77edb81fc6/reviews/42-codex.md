## One container's build window can close a later container's window too early
- where: src/store/container.ts:123 (markPopulating)
- scenario: Register stack A, queue a microtask that registers a second tab in stack B, then register stack B with show: 'dropped', a declared active first tab, and that first tab. A's queued clear runs before the queued second-tab registration and clears B too. The second tab steals selection even though its registration was queued before B was registered and belongs to B's initial build.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: one store-wide microtask clears per-container windows
- confidence: sure

## Writing an ignored flat activeId suppresses an effective nested stack arrival
- where: src/store/container.ts:111 (writeContainerConfig)
- scenario: A floating wrapper around a stack has nested inner options with show: 'dropped'. During a move into it, a synchronous strategy hook patches only the outer activeId. The wrapper ignores that key because it reads inner, yet inspecting the patch alone marks the selection as explicitly superseded. The arriving tab stays in the background although the effective stack selection was untouched.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: patch interpreted without its enclosing config
- confidence: sure

## A hidden sibling makes raising the frontmost visible flow pane write a new rank
- where: src/store/focus/focus.ts:105 (raisedRank)
- scenario: In a flow container with visible panes A and B, raise B, then hide B. A is now the only painted pane. Raising A still writes a rank above B's and emits node.placementChanged. The documented raise of the pane already on top should be a no-op, and the React paint order only contains visible panes.
- evidence: read
- severity: medium
- size: function
- cause: top-pane check includes hidden siblings
- confidence: sure

## Focusing a pane that needs no raise opens a raise transaction when another pane was focused
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a flow container with raise: 'focus' and panes A and B, focus B, return to A, then focus B to put it on top. Focus an unrelated pane outside the container, then return to B. B already paints on top, so no rank is written, but transaction.begin and transaction.end still fire with label 'raise'. Bracketed listeners observe a composite raise for the focus-only change. The same false bracket occurs when every raise-enabled ancestor is arrange-locked.
- evidence: read
- severity: low
- size: function
- cause: potential raises trigger a bracket before checking eligibility
- confidence: sure

## A policy can enqueue a store change through a close-request listener
- where: src/store/events.ts:233 (StoreEmitter EMIT_AROUND)
- scenario: A successor policy calls requestClose for another visible pane and returns undefined. A node.closeRequested listener implements closing by hiding that pane. The emitter queues the request during the original hide and delivers it after the policy guard has cleared, so the other pane is hidden and no policy-mutation refusal is recorded. The policy can thus initiate a store change through the normal close API.
- evidence: read
- severity: medium
- size: line
- cause: event emission bypasses the policy mutation guard
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 5 findings, files read: 8 -->
