## Store event emission can bypass the policy mutation guard
- where: src/store/events.ts:269 (StoreEmitter emit-around handler)
- scenario: An accept policy calls the public typed `store.events.emit('node.metaChanged', ...)`, and a listener responds by trying to change the store. The emission is delivered synchronously during the policy, and the emitter catches the listener's mutation error. Even aside from that guard on the listener, the event and any external listener effects have already happened. In a successor policy the same emission is instead queued in the open transaction and its listener can mutate after commit, with no policy refusal at all. Direct emissions from a policy should be refused before delivery or queueing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: policy guard checks only the close request event
- confidence: sure

## Selecting a child can write a config key the stack will ignore
- where: src/store/container.ts:203 (setActiveChild)
- scenario: In a visible floating strategy wrapping a stack, pass the ID of a floating child to `store.setActiveChild`. It passes the direct-child check and replaces the tiled stack's active ID with the floating child's ID. The stack never receives that child in its items. If the second tiled tab was active, the body falls back to the first tiled tab. Reject a child outside the effective stack before writing its selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct membership check omits the wrapped stack's item filter
- confidence: sure

## A preset that renders children in CSS flow can reorder them on raise
- where: src/store/focus/focus.ts:99 (isFlowParent)
- scenario: Give a recursive React Panel a container with `strategyId: 'flow'` and `config: { raise: 'click' }`, with two nested panels and no explicit render hint. With no registered strategy for that ID, the preset renders those children in CSS flow and resolves paint depth from placement ranks. Clicking the first child uses the placed raise path and moves it to the end of the row instead of raising its paint rank in its existing slot.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/presets/zone/Zone.tsx
- size: design
- cause: preset fallback rendering mode disagrees with the store's flow test
- confidence: sure

## Focus succession can discard its candidate without trying a remaining visible pane
- where: src/store/focus/succession.ts:83 (succeedFocus)
- scenario: In a hosted strip ordered A, B, C, use an `includeChild` callback that includes every child while the store has a focused pane and includes only C when focus is empty. Focus A and hide it. B is the first eligible successor while A still holds focus. After `blurAll`, the second visibility check drops B, and the handoff emits `to: null` even though C is visible and focusable. Retry the search against the post-blur projection when the first candidate becomes ineligible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: candidate selection and final validation use different focus states without a retry
- confidence: sure

## Stack fallback and layout disagree about the active tab under zoom
- where: src/store/fallback.ts:10 (effectiveStackActive)
- scenario: In a visible stack ordered A, B, C, set `activeId: A`, `zoom: B`, and `fallback: 'next'`. B is the only displayed tab. Hide B. Layout stops honoring its zoom and displays A because the store treated A as active and never applied B's next-tab fallback to C.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts, src/focus/strategy-visibility.ts
- size: function
- cause: fallback resolves selection from activeId without considering effective zoom
- confidence: likely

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
