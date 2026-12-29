## Splitting a resize-locked fill pane clears its fill setting
- where: src/store/wrap.ts:271 (assertSplitAllowed)
- scenario: In a strip, set a pane's placement to `{ fill: true }` and then lock its resize axis. Call `splitInto` using that pane as the source, with no size or share set. The check passes, and the forced arrival patch deletes `fill`, even though the resize lock guards that key.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: line
- cause: split preflight omits a cleared placement key
- confidence: sure

## Stacking tabs from different pages of one pager leaves them on separate pages
- where: src/store/wrap.ts:148 (stackNodes)
- scenario: Mount an assigned `pageStrategy(stackStrategy)` container showing page 0, with the onto tab on page 0 and the source tab on page 1 in the same container. Call `stackNodes(source, onto, { id })`. The existing-stack branch uses a same-parent move, which only reorders and skips the pager's `land` hook. The source keeps page 1, so it never joins the onto tab on page 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent shortcut skips page assignment
- confidence: sure

## Files read
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 4 -->
