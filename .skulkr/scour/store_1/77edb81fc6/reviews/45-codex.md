## Activating a tab inside a pager writes to the wrong config bag
- where: src/store/container.ts:203 (setActiveChild)
- scenario: Use a hosted pageStrategy(stackStrategy) with two visible tabs on the same page and config.inner.activeId set to the first. Calling setActiveChild(parent, second) writes config.activeId at the top level, so the first tab stays selected. The call should change the active tab in the inner stack. useStack's activate callback reaches this same path even though its read path can find the inner stack through the registry.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: runtime stack lookup skips page wrappers unless a preview strategy is supplied
- confidence: sure

## Selecting a floating child can switch away from the selected tiled tab
- where: src/store/container.ts:203 (setActiveChild)
- scenario: In floatingStrategy(stackStrategy), keep tiled tabs A and B, select B, and have a floating sibling C. Calling setActiveChild(parent, C) passes the childOrder check and writes C as the inner stack's activeId. C never enters the stack's item list, so its body switches from B to the first tiled tab A. An ineligible selection should leave B selected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection validates parent membership without checking the stack's forwarded items
- confidence: sure

## Focus handoffs report a raise transaction when every raise is a no-op
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: Focus A in one container, then focus B in another container with raise set and lock.arrange enabled. The handoff sends transaction.begin and transaction.end labelled raise even though the lock prevents any raise. The same happens when B already paints on top. A focus-only change should avoid the raise pair, as the existing no-movement check does when there is no previous focus. A history listener bracketing snapshots on that pair can create an extra undo step for the focus-only handoff.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the presence of prior focus bypasses all raise eligibility checks
- confidence: sure

## A forced raise suspends locks for writes made by a placement owner
- where: src/store/focus/focus.ts:161 (raiseIn)
- scenario: Register a placement control for a desktop window with an implicit cascade position. Run store.raise(window, { force: true }) under the desktop's arrange lock. The raise calls the placement owner to preserve the window's position. If that callback changes layout through the store, its own writes also inherit the suspension. For example, a callback that hides a companion pane can hide one protected by lock.hide without supplying force to hideNode. MutateOptions.force is documented as bypassing guards for the requested call.
- evidence: read
- severity: medium
- fix: src/store/participants.ts, src/container-host/wire.ts, src/container-host/strategy-calls.ts, src/container-host/placement.ts
- size: design
- cause: the per-call override is implemented as a suspension across host callbacks
- confidence: sure

## An inner raise can redirect focus and still raise the old branch above it
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Put desktop group G and pane B in an outer container with raise: 'focus', ordered G then B. Give G raise: 'focus' too. Focus a window in G whose desktop raise invokes a placement control, and have the control focus B. B is already topmost when that nested focus call returns. The original focus call resumes its captured list of ancestor raises and moves G above B, even though B now holds focus. The outer raise should follow the current focus path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending ancestor raises outlive a focus change made by a synchronous placement owner
- confidence: sure

## Focus succession can stop after blur even when another pane is now shown
- where: src/store/focus/succession.ts:76 (succeedFocus)
- scenario: In a hosted row with focusable panes A, B and C, let includeChild show A and B while A has focus, and A and C otherwise. Hide A while focused. The built-in choice finds B while focusedIdTruth is still A. blurAll then makes C the shown pane. The final eligibility check rejects B and the store reports a null successor without trying C, even though C is visible and focusable in the state the operation commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: successor selection is made before blur and never retried if blur changes eligibility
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

<!-- done: 6 findings, files read: 8 -->
