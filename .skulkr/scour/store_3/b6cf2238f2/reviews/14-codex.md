## An animation frame is reported after a pending observer removes its node
- where: src/store/turn.ts:95 (publishTurnFrame)
- scenario: With throttling enabled, flush the card's registration, start a 90-degree turn, and unregister the card from its next `throttle.pending` listener. The first interpolated tick calls the listener inside `markDirty`, then emits `turn.frame` for the already unregistered card. If the listener reuses the ID, the event appears to belong to the replacement. An old frame should be reported before the teardown or suppressed once superseded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending observers run before the frame event
- confidence: sure

## Stacking overwrites a tab selected by a synchronous move observer
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Start with a stack whose active tab is A and another tab B. Stack an external visible pane C onto A. A `node.moved` observer reacts to C's arrival by calling `setActiveChild(stack, B)`. With default stack config, the move itself leaves B selected, but `stackNodes` immediately writes C over it. The new-wrapper path also reapplies the default selection when `show: 'dropped'` is enabled. The explicit selection made during the arrival should survive, as selections made during `splitInto` already do.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default activation replayed after synchronous arrival observers
- confidence: sure

## Splitting clears pane sizes written for the new strip
- where: src/store/wrap.ts:356 (splitInto)
- scenario: A host listens for `node.moved` into the new strip and sets the arriving pane's `placement.size` to match a saved width in that strip. The handler runs after the pane has joined the strip, but the split then clears both panes' `size` and `share` unconditionally, so the layout discards the new width. The cleanup is for sizes carried from the old parent and should preserve sizes written for the destination.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outgoing placement cleanup runs after arrival observers
- confidence: sure

## Strict splitting installs unchecked minimums on hidden panes
- where: src/store/wrap.ts:350 (splitInto)
- scenario: Hide the source pane after setting its maximum width to 100px. Split it beside a visible pane with `strict.minSize.w: 150` and enough space for the visible pane. The strict check skips the hidden source before checking its maximum, but the commit writes a 150px minimum to it anyway. Showing it later gives layout contradictory size hints. For panes omitted from the fit check, the split should either leave their floors alone or validate their ceilings before installing new floors.
- evidence: read
- severity: low
- fix: src/split.ts
- size: function
- cause: floor application covers panes that floor validation skips
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 4 findings, files read: 3 -->
