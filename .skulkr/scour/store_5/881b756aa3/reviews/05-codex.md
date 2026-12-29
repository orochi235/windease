## splitInto clears a locked pane's fill placement
- where: src/store/wrap.ts:271 (assertSplitAllowed)
- scenario: Give a pane placement `{ fill: true }` and `lock: { resize: true }` without size or share, then split another pane next to it with `store.splitInto`. The preflight skips the resize lock and the forced arrival removes `fill`. The split should refuse the resize write unless the caller passes force, just as it does for size and share.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: line
- cause: resize preflight omits a removed placement key
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 1 findings, files read: 4 -->
