## A transaction started by a registration listener can reverse focus events for the same node
- where: src/store/core.ts:238 (transact)
- scenario: Focus A, then register B with its focus machine already focused. In B's node.registered listener, call store.transact(() => store.focusNode(A)). Registration already blurred A and queued that transition. The nested transaction reports A becoming focused and ends, then registration reports A becoming blurred. An event consumer ends with A blurred while the store has A focused.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/lifecycle.ts
- size: function
- cause: transaction suspends an older focus queue before it starts draining
- confidence: sure

## A blur listener can split a focus-driven raise across undo steps
- where: src/store/focus/focus.ts:44 (focusNode)
- scenario: A and B share a placed parent with raise set to focus and arrange locked. Focus A, then have A's blur listener unlock arrangement. With B behind A, focus B. The first raise scan skips the locked parent, so A blurs before transaction.begin. The second scan raises B inside the transaction. A history consumer bracketing changes on the transaction events captures a starting snapshot with no focus, so undo of the raise fails to restore A's original focus.
- evidence: read
- severity: medium
- size: function
- cause: potential raise scan excludes parents a blur observer can unlock
- confidence: sure

## Replacing a stack's config during a move can let arrival override the replacement's selection
- where: src/store/container.ts:105 (stageContainerConfig)
- scenario: Move a visible pane into a stack whose config has an explicit activeId and show set to dropped. A node.moved listener resets the destination config with updateContainerConfig(stack, null), then writes { show: 'dropped' } to restore the policy with the default first-tab selection. Neither patch advances activeSelectionWrites, so captureArrivalSelection still treats the old selection as untouched and activates the arriving pane over the listener's default selection. Clearing activeId with an explicit undefined field in a merge patch preserves the listener's choice.
- evidence: read
- severity: low
- size: function
- cause: selection token tracks patch keys and misses activeId cleared by config replacement
- confidence: sure

## Previous-tab fallback can skip a displayed neighbor when the host filters out a child
- where: src/store/fallback.ts:37 (stackFallback)
- scenario: Attach a stack ContainerHost with includeChild excluding X. The store order is A, D, X, B, C, activeId is B, and fallback is prev. Hide B. The store sees X as lifecycle-visible and writes activeId X. The host filters X out and displays A as its default, although D is the previous tab in the host's layout.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/focus/strategy-visibility.ts, src/store/move/move-nodes.ts
- size: design
- cause: fallback uses lifecycle visibility without the host's child filter
- confidence: sure

## Focusing the pane already on top still emits a raise transaction when focus comes from elsewhere
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Focus a separate root or a pane in another container, then focus the last pane in an unlocked container configured with raise set to focus. Even with no mutation listeners, the potential-raise scan brackets the focus handoff with a transaction labelled raise. The actual raise scan finds nothing to move. The same focus operation from an empty focus state emits no transaction, and the store policy test expects no transaction when nothing moves.
- evidence: read
- severity: low
- size: function
- cause: potential raise opens a transaction without an actual reorder
- confidence: sure

## An arrival excluded by the host can switch the visible stack tab

- where: src/store/container.ts:175 (stageArrival)
- scenario: Attach a stack ContainerHost whose includeChild excludes utility panes. A and B are displayed as tabs, B is selected, and show is set to dropped. Move a visible utility pane into the stack. The store selects the utility pane, but the host omits it and falls back to A. A pane that never appears as a tab has displaced B.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: arrival eligibility checks lifecycle and membership without the host's child filter
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 6 findings, files read: 5 -->
