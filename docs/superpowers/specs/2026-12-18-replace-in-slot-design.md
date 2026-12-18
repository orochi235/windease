# One replacement takes over a child's slot

**Status: built** 2026-12-18, for 3.0.0, under Mike's go-ahead for all seven scour optimizations. It ends
the `[scour]` entry in `TODO.md` about replacing a slot's occupant (45 defects, 2 high).

## The problem

Four operations put one node where another was: `stackNodes`, `splitInto`, `split` in wrap mode, and `unsplit`. Each
carries the slot across by hand, in its own order, and the parent remembers the old child's id in more places than any
of them lists:

| What the parent keeps | Who carries it today |
| --- | --- |
| the index and the pin | `captureWrapSlot` and `restoreWrappedSlot`, and the same reads again in `applyWrap` and `planUnsplit` |
| the placement | each operation copies it and deletes `pinned` |
| the sizing hints | `replacementSizingHints`, called by three of the four |
| `config.zoom` and `config.activeId` | `transferWrappedSelection` in `wrap.ts` and `transferReplacementSelection` in `split.ts`, near copies |
| a floating position | `float.replace`, or `float.place` and `float.release` |
| **a floating pane anchored to, or filling, the replaced pane** (`anchorTo`, `fill`) | **nobody**: both fall back to the container |
| **an id in a custom strategy's config or state** | **nobody** |

The selection copies also know which strategies have a `zoom` and which an `activeId`, by the strategy's name.

## The change

### 1. A strategy renames a child in what it keeps

```ts
renameChild?(input: {
  from: TId;
  to: TId;
  items: LayoutItem[];              // before the replacement, `from` in its slot
  state: TState;
  options: Record<string, unknown>;
}): { state?: TState; options?: Record<string, unknown> };  // `options` is a patch
```

- `stack` renames `zoom` and `activeId`. When `activeId` names no tab, the first one shows; if that is `from`, it writes
  `activeId: to`, as the store does now, so a step of the replacement can't pick another.
- `strip` renames `zoom`.
- `floating` renames the key in `at`, and `anchorTo` and `fill` in every other entry.
- `forwardInner` forwards it, so `page`, `desktop`, `floating`, and `warp` carry the inner answer out through
  `writeOptions` and `state.wrap`. No wrapper lists a key.

`float.replace` is removed. `floating`'s `renameChild` answers the same question, and `prepareFloatSlot` places by
coordinates only when renaming left the state as it was, which is the case for `desktop`.

### 2. One primitive in the store

`src/store/replace-slot.ts`:

```ts
const slot = captureSlot(c, outgoing, incoming, { strict? });
slot.placement;   // for the incoming record: no pin, the float record already the wrapper's
slot.hints;
slot.transfer();  // once the incoming child is in the row: state, config, float position
slot.restore();   // once the outgoing child has left: index and pin
```

All four operations go through it. `transferWrappedSelection`, `transferReplacementSelection`, `captureWrapSlot`, and
the store's `RESTORE_REPLACEMENT_SLOT` method are deleted.

### 3. What keeps it from coming back

A lint rule (`scripts/one-slot-replacement.grit`) refuses `replacementSizingHints` and `prepareFloatWrap` outside
`replace-slot.ts` and the files that define them, so a fifth operation can't assemble a replacement by hand.

A test table runs every built-in strategy that keeps an id, bare and inside each wrapper, through all four operations, and
checks that no config or state still names the outgoing child.

## What it breaks

`FloatHook.replace` is gone; a strategy that had one moves it to `renameChild`. A custom strategy that keeps child ids in
its config or state should add `renameChild`; without it, nothing changes for that strategy.

## What it does not cover

- `lastFocusedId` names a descendant, and moving a pane into a wrapper keeps it a descendant. `clearDepartedFocus` and
  `rememberFocus` already handle it.
- `autoUnsplit` deciding when to dissolve a group, and the wrap preflight. Those are about whether to replace, not how.

## What the build changed

- `captureSlot` runs inside the operation's transaction and includes the size record a float leaves. Clearing that record
  from the panes going into a wrapper is a separate step, `prepareWrapDock`, since an unsplit has no such panes.
- A third difference from the old store, found by `compare-stores.mjs`: when a stack's default tab sits beside a pinned
  one, splitting it now names the wrapper in `activeId`, as it always did with no pin. The old code read the tabs after
  the pin had shifted them.

## Build order

1. Done: `src/replace-slot.test.ts` reproduces the `anchorTo` and `fill` loss under `it.fails`.
2. `renameChild` on `stack`, `strip`, and `floating`, forwarded; the test table against the hook alone.
3. `captureSlot`, and the four operations moved one at a time, `unsplit` last. Check each with
   `scripts/compare-stores.mjs`, whose only differences should be the two rows nobody carries today.
4. Remove `float.replace` and the old helpers, add the lint rule, and update the README, CHANGELOG, and the strategy
   guide (`src/guide/07-09-writing-a-strategy.stories.mdx`).
5. A story with a floating pane anchored to a pane you can split, with a browser test.
