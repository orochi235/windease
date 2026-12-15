## Split arrivals expose old-parent sizes and erase sizes set by arrival listeners
- where: src/store/wrap.ts:354 (splitInto)
- scenario: Split a pane with a fixed width into a new strip. In a node.moved listener for that strip, the host sees the old width and sets a width for the new strip. Both moves have already emitted their arrival events before splitInto clears size and share, so the listener sees stale placement and its new width disappears. The move should clear the old placement before announcing arrival so that a size set in the new parent survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement reset after arrival events
- confidence: sure

## Restoring a wrapper pin can reverse two surviving pins
- where: src/store/wrap.ts:536 (restoreWrappedSlot)
- scenario: Start with child order [source, P, target, Q, R], with P, target, Q and R pinned in slots 1 through 4. Split source onto target at the start edge. The intermediate removals clamp the survivors to P at 1, Q at 2 and R at 3. Restoring the wrapper to slot 2 releases only Q from pin routing, placing it in slot 0 ahead of P. Moving these panes should keep the surviving pins in their relative order, with P and Q in slots 0 and 1.
- evidence: read
- severity: medium
- fix: src/pinning.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: inherited pin displaces a clamped pin as if it were unpinned
- confidence: sure

## A floating pane can vanish when it is replaced by a stack or split
- where: src/store/wrap.ts:217 (stackNodes), src/store/wrap.ts:335 (splitInto)
- scenario: Give a pane hints.preferredSize and drag it to a free position under floatingStrategy, then wrap it with another pane. The wrapper inherits placement.floating but receives no preferred size and no entry for its ID in the parent's floating state. The floating strategy withholds the unsized wrapper, while the pane's departure clears the old position. The wrapper should occupy the floating slot that was split or stacked.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/container-host/strategy-calls.ts
- size: design
- cause: wrapper replaces placement fields without transferring the floating slot
- confidence: sure

## Stacking a hidden panel can switch an existing stack to an unrelated tab
- where: src/store/wrap.ts:184 (stackNodes)
- scenario: An existing stack has visible tabs A and B in that order and B selected. Call stackNodes with a hidden panel C and onto A. The ordinary move's showArrival skips C because it is hidden, but stackNodes then overwrites activeId with C. Layout cannot select C and falls back to A, switching away from B even though the added panel cannot be shown. The visible selection should stay B until a visible tab is selected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional activation after moving a hidden child
- confidence: sure

## Destroying a new wrapper from its registration event leaves a partial wrap
- where: src/store/wrap.ts:229 (stackNodes), src/store/wrap.ts:348 (splitInto)
- scenario: A host listens for node.registered and vetoes a newly generated group by sending destroy to its lifecycle, the direct transition supported by the store. The wrapper is already attached to the outer parent. showNode throws illegal-transition, and the transaction leaves a destroyed wrapper registered and the two original panes unmoved. The operation should reject without leaving the wrapper in the parent's order.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: registration observers can terminate the wrapper before it is shown
- confidence: sure

## Store subscribers can produce unhandled promise rejections
- where: src/store/store.ts:90 (constructor)
- scenario: Register an async subscribe callback that awaits saving the published state and rejects when the save fails. It typechecks against the void callback signature. notify catches synchronous exceptions but drops the returned promise, producing an unhandled rejection. A failed async subscriber should be reported with the same isolation as a synchronous subscriber or an async store event listener.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription dispatch ignores the callback's return value
- confidence: sure

## A frame event can arrive after its node has been unregistered
- where: src/store/turn.ts:96 (publishTurnFrame)
- scenario: In a throttled store, flush after establishing a turn's baseline and unregister the card from throttle.pending when its next frame becomes dirty. markDirty calls that listener synchronously and unregister removes the card and cancels its turn. Control then returns to publishTurnFrame, which emits turn.frame for the removed ID. A frame listener looking up the card sees it absent, or sees a replacement if the pending listener registered the same ID again. Frame notification should precede the pending observer or verify the frame is still current.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending observers run before the frame notification
- confidence: sure

## Strict split can write a minimum larger than a hidden pane's maximum
- where: src/store/wrap.ts:350 (splitInto)
- scenario: Split a hidden source with hints.maxSize.w of 80 onto a visible target in a 400-pixel slot and pass strict.minSize.w of 120. Strict admission skips the hidden source, but the mutation still sets its minSize.w to 120. When the caller shows the source, its minimum and maximum cannot both hold. The same split refuses a visible source with this conflict before mutating. Validate the floor for every pane receiving it, even if only the visible panes count against current layout capacity.
- evidence: read
- severity: low
- fix: src/split.ts
- size: function
- cause: floor validation and floor writes use different pane sets
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 8 findings, files read: 3 -->
