## splitInto clears a resize-locked pane's fill setting
- where: src/store/wrap.ts:271 (assertSplitAllowed)
- scenario: Give a strip pane `placement: { fill: true }` and `lock: { resize: true }`, with no explicit size or share. Splitting it alongside another pane passes the permission check and the forced wrapper move clears `fill`. The documented resize guard covers fill, so this should throw before wrapping unless the caller supplies force.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: line
- cause: fill omitted from the resize permission check
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 1 findings, files read: 4 -->
