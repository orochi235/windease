## A destroyed arrival can replace the selected tab
- where: src/store/move/settle.ts:218 (showArrival)
- scenario: A stack has `show: 'dropped'` and its second tab selected. A `node.moved` listener destroys an arriving tab via its lifecycle machine, as supported by the direct-lifecycle store tests. The arrival then overwrites `activeId` with the destroyed tab's ID. The stack falls back to its first visible tab instead of retaining the second.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: arrival guard excludes hidden children only
- confidence: sure

## Setting a pin can undo a synchronous unpin of that same child
- where: src/store/pins.ts:51 (applyPin)
- scenario: A child already pinned at 0 is pinned at 1. A `node.pinnedChanged` listener sees the new pin and immediately unpins the child. Once reorder returns, the original `setPinned` writes the pin at 1 again, so the listener observes the removal and then unexpectedly gets a third pin event and a pinned child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redundant post-reorder pin write ignores intervening edits
- confidence: sure

## Stacking into an existing stack activates a tab that a move listener hid
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A stack has three visible tabs and its second tab is active. Stack an external pane onto that second tab, and let a `node.moved` listener hide the arriving pane. The ordinary move honors the hide and leaves selection alone. The stack-specific write then points `activeId` at the hidden pane, making layout fall back to the first visible tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional activation after arrival handling
- confidence: sure

## Stack wrapping can apply dropped-tab activation twice
- where: src/store/wrap.ts:233 (stackNodes)
- scenario: Stack two independent panes into a new stack with `show: 'dropped'`. The target arrives first and the source arrives second. When the second move selects the source, a `container.configChanged` listener selects the target. The wrapper's extra arrival pass selects the source again, overriding the listener's selection.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts
- size: function
- cause: wrapper and individual moves both own arrival selection
- confidence: sure

## A pending observer can make a frame event refer to a reused ID
- where: src/store/turn.ts:96 (publishTurnFrame)
- scenario: With throttling enabled, a turn frame creates a pending episode. A `throttle.pending` listener unregisters the turning node and mounts a replacement with the same ID. The old tick resumes and emits `turn.frame` for the replacement even though its angle never changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending callbacks run before the frame event
- confidence: sure

## A stack drop can move the tab and then throw when its destination dissolves
- where: src/store/wrap.ts:185 (stackNodes)
- scenario: A non-root stack has one tab, an auto-pruning group containing the source pane. Stack that pane onto the group. If a `node.moved` listener enables auto-unsplit on the stack, the move prunes the empty group and dissolves the stack, lifting the source to the grandparent. The following active-tab update throws for the missing stack after those mutations have already committed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination lifetime checked only before move settlement
- confidence: sure

## Source pin indices disagree with the child order during move notifications
- where: src/store/move/settle.ts:57 (settle)
- scenario: A source contains `[a, b]` with `b` pinned at 1. Move `a` to another container. A synchronous `node.moved` listener sees the source truth order `[b]` but `getPinnedIndex(b)` still returns the now-out-of-range index 1. The pin is clamped to 0 only after the move notification.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: source pin repair deferred past move notification
- confidence: sure

## Hint patches accept values that can strand a scheduled turn
- where: src/store/store.ts:343 (Store.setHints)
- scenario: A caller forwards a rotation input's string value using `setHints(id, { turn: input.value })`. The patch type accepts it and the store saves it as a numeric hint. A subsequent timed `turnTo` installs a pending turn and then throws when formatting the string with `toFixed`, before emitting the event that schedules the frame driver.
- evidence: read
- severity: low
- fix: src/store/patches.ts
- size: design
- cause: untyped hint patch bypasses NodeHints field types
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 8 -->
