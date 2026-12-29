## Splitting a resize-locked fill pane silently clears its fill setting
- where: src/store/wrap.ts:271 (assertSplitAllowed)
- scenario: Give either pane placement `{ fill: true }` with no size or share, then set `lock.resize` and call `splitInto` without force. The validation skips its resize lock and the forced wrapper move clears `fill`. Clearing this reserved resize key should require permission, just as clearing size or share does.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: line
- cause: resize guard omits fill from the keys that the split clears
- confidence: sure

## A source departure hook can make a wrap take the target from a different parent
- where: src/store/wrap.ts:432 (moveIntoWrapper)
- scenario: Split a pane from a hosted container onto a pane in another row, using `edge: 'start'`. Have the source container's strategy `depart` hook move the onto-pane to a third row and then set `lock.dragOut` there. The split has already captured the onto-pane's old slot and checked permission against the old row. It then looks up the onto-pane again by ID and forcibly moves it out of the third row. The split should reject the changed target and roll back, preserving the target and the original slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forced target move uses pre-hook permission and slot data
- confidence: sure

## A departure hook can leave a successful split with only one of its two panes
- where: src/store/wrap.ts:379 (splitInto)
- scenario: For an end-edge split across two rows, let the source row's hosted `depart` hook move the onto-pane, which is already inside the new strip, to a third row. The strip already has `autoUnsplit`, so that move can dissolve it and promote the source into the original target row. The outer split still returns success without a strip containing the two panes. A split that lost one of its panes during the operation should roll back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no final check that both pane registrations still occupy the split
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 4 -->
