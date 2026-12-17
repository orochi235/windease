## An inner raise can move focus out of a branch that the same operation then raises
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Put a desktop inside a placed parent, with both configured to raise on focus, and register a placement control on a desktop pane. When focusing that pane raises it, have the control move the pane to another container. The outer raise still acts on the original desktop because the ancestor list was captured before the control ran. It can reorder a branch that no longer contains the focused pane. The remaining raises should follow the live focused branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor list survives reentrant placement callbacks
- confidence: sure

## Selecting a floating child as a tab displaces the current tab selection
- where: src/store/container.ts:195 (setActiveChild)
- scenario: Use a floating strategy over a stack, with tiled tabs A and B and floating child F in the same container. Activate B, then call setActiveChild(parent, F), using a child ID obtained from the container. The call succeeds and writes F into the inner stack's activeId. The stack never receives F, so it falls back to A and B disappears. The setter should refuse children outside the stack's tab set and preserve its selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validates container membership without validating stack membership
- confidence: sure

## A tab switch writes to the wrong config in a paged stack
- where: src/store/container.ts:203 (setActiveChild)
- scenario: Mount a host using pageStrategy(stackStrategy), with visible tabs A and B on the same assigned page. Call setActiveChild(parent, B), or call activate(B) from useStack. The setter resolves the pager as though it has no inner stack and writes a top-level activeId. Page passes config.inner to the stack, so A remains displayed. The switch needs to write the inner activeId.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: tab selection does not traverse a page wrapper on the write path
- confidence: sure

## A successor promoted out of a split misses the raise in its new parent
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: In a placed strip with enough room for both panes and raise set to 'focus', put an autoUnsplit group before an ordinary sibling. Use restoreFocus on the first pane in the group, then unregister it. Succession correctly picks the group's survivor using the projected layout. The outer raise still targets the group, which the projected layout has replaced with the survivor, so the visibility check skips it. Unsplit then installs the survivor in the first slot, leaving it behind its sibling even though the survivor would also remain shown in the last slot.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/store/lifecycle.ts
- size: design
- cause: succession uses projected membership for visibility and live membership for raising
- confidence: sure

## Changing a group's automatic teardown can leave a cached drop preview stale
- where: src/store/container.ts:308 (setAutoUnsplit), src/store/container.ts:323 (setAutoPrune)
- scenario: While dragging the only child out of an autoPrune group, cache the destination host's preview of the move, then disable autoPrune on the source group. The store version changes, which makes the old outcome unusable. Neither setter reports a change, so the destination host keeps returning its cached preview without checking that version. Its own container record also stays the same, so its publication subscriber can miss the change. A layout read should discard that outcome and stop showing the old result.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/container-host/wire.ts
- size: design
- cause: teardown policy changes bypass preview invalidation
- confidence: sure

## A new tab can suppress the departure fallback even though it was absent before the move
- where: src/store/fallback.ts:26 (stackFallback)
- scenario: A stack has visible tabs A and B, fallback 'next', and activeId C pointing to a tab that is currently absent. A is displayed. Move A out and have the source strategy's supported depart hook register and show C. effectiveStackActive evaluates the old order and identifies A as the departing active tab. stackFallback then finds C in the current visible set and treats it as the old active tab, so B is skipped and C takes over. The departure fallback should use the active tab from the order before the move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: configured selection checked against post-departure visibility without the old order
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
