## A policy can queue an event that mutates the store after its guard ends
- where: src/store/events.ts:269 (StoreEmitter[EMIT_AROUND])
- scenario: A successor policy emits `node.registered` with an existing pane's ID and returns a successor. A registration listener that initializes pane metadata runs after the hide commits, when the policy guard is gone, and changes the store in response to a registration that never occurred. Policy-originated emissions should be refused like a direct write or a close request.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: policy guard covers only close requests
- confidence: sure

## Activating a tab in a paged stack writes to the wrong config bag
- where: src/store/container.ts:203 (setActiveChild)
- scenario: Mount `pageStrategy(stackStrategy)` with visible tabs A and B on assigned page 0 and `config.inner.activeId` set to A. Call `setActiveChild(parent, B)`, including through `useStack().activate(B)`. The stack lookup does not unwrap the pager on this path, so the setter writes outer `activeId: B` and the pager keeps showing A from its inner options.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: tab activation resolves wrapper config without unwrapping page strategies
- confidence: sure

## A focus-driven raise can follow an ancestor path that a placement control has changed
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Give an outer container and its nested desktop `raise: 'focus'` and focus a pane in that desktop. An implicit-position placement control runs during the inner raise and moves the focused pane to a different visible container. The loop still raises the old desktop inside the outer container from its pre-callback list and never considers the focused pane's new ancestor path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor raise plan is captured before synchronous placement callbacks
- confidence: sure

## A flow raise allocates a rank below a higher-ranked hidden sibling
- where: src/store/focus/focus.ts:109 (raisedRank)
- scenario: In a flow container with A, B and C, raise C to rank 10 or give it that rank with `patchPlacement`, then hide C. Raise A over visible B. A gets rank 1 because the allocation only sees visible children, though the concepts guide specifies one above the highest sibling rank. Showing C again puts it above the pane raised most recently. A pane already on top among visible children can still take the existing no-op path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the visible-top check also supplies the maximum rank
- confidence: sure

## Clicking the displayed tab can hide it while leaving store focus on it
- where: src/store/focus/focus.ts:148 (raiseIn)
- scenario: Set `raise: 'click'` on a placed stack with visible children A and B and no configured active ID. The stack displays A. Clicking A calls `store.raise(A)`, which moves A behind B in child order and switches the body to B while A can still own focus. The focus-driven raise already checks whether the prospective order withholds its own pane. The click-driven raise skips that check even though it is a paint-order operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit raises omit the prospective visibility check
- confidence: sure

## Focus succession stops when blurring the old pane invalidates its first choice
- where: src/store/focus/succession.ts:83 (succeedFocus)
- scenario: A visible strip contains focused A followed by B and C. Its host's `includeChild` exposes B while A owns focus and always exposes C. Hiding A picks B while A still owns focus. `blurAll()` then makes B ineligible and the second visibility check rejects it, but succession emits `to: null` even though C is still visible and focusable. Choose again against the post-blur view when the first candidate no longer qualifies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidation after blur has no fallback selection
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
