# Findings — core_2

## The documented serialize/deserialize pairing makes undo stick on one step and kills redo
- where: src/history.ts:12 (HistoryController class doc; `commit`)
- scenario: the class doc says "pair it with `serialize`/`deserialize` to get history over a `Store`", and the guide (src/guide/09-05-undo.stories.mdx) wires it as `store.subscribe(() => history.push(serialize(store)))` plus `undo() { deserialize(store, history.undo()) }`. `deserialize(store, snap)` hydrates in place through `unregisterNode`/`registerNode` (src/snapshot.ts:721-736), which notifies subscribers, so the subscriber pushes the restored snapshot. With stack [A,B,C] at cursor 2: undo → cursor 1, returns B; hydrate → push(B') truncates the redo tail → stack [A,B,B'], cursor 2. The next undo returns B again, forever. Redo is never possible. Expected: undo walks back to A, and redo works. HistoryController has no way to tell a restore apart from a user edit (no suppress/"applying" flag), and the doc doesn't warn about it.
- severity: high
- fix: src/history.ts, src/guide/09-05-undo.stories.mdx
- size: function
- cause: restore re-enters push; no reentrancy guard or documented suppression
- confidence: likely

## Gesture.release reports `onEnd('commit')` when the commit threw
- where: src/gesture.ts:121-128 (Gesture.release)
- scenario: `commit(target)` throws, for example a `store.split` that raises `NoSpaceError`/`LockedError`, or a move the strategy rejects. The `finally` runs `this.end('commit')`, so `onEnd` gets `'commit'` and the trace has no cancel line. A host that uses `onEnd('commit')` to announce success or clear state treats a failed drop as committed. Under `undo.transact`, the store's `transaction.end` carries `threw: true`, but the gesture's own end doesn't. Expected: a throw ends the gesture as `'cancel'` (or with a distinct outcome) and still rethrows.
- severity: medium
- size: function
- cause: finally hard-codes 'commit'
- confidence: sure

## Files read
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/layout-node-adapter.ts

<!-- done: 2 findings, files read: 12 -->
