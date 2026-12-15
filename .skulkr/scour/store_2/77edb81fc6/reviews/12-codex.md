## Wrapping an unpinned target can move its replacement past a pinned sibling
- where: src/store/wrap.ts:359 (splitInto)
- scenario: Start with [source, a, pinned, target, b] in a strip, with pinned holding index 2. Split source onto target with edge 'start'. The temporary wrapper starts at index 3, but removing source makes pin preservation put the wrapper at index 1. Removing target then leaves [a, wrapper, pinned, b]. The replacement should occupy the target's slot after pinned, using index 3 as the next free slot. stackNodes takes the same early-insertion path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final slot restoration only runs for a pinned target
- confidence: sure

## Stacking into an existing stack can select a tab the arrival observer hid
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: An existing stack has visible tabs A and B, with B selected. Stack a visible source onto B and have a node.moved listener hide the source on arrival. The normal move-arrival hook skips the hidden source, but stackNodes then overwrites activeId with its ID. Layout falls back to A and loses the selection of B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional activation after the move
- confidence: sure

## Strict split can assign a hidden pane a minimum above its maximum
- where: src/store/wrap.ts:350 (splitInto)
- scenario: Split a hidden source pane with maxSize.w = 100 onto a visible target with strict.minSize.w = 150 and enough room for the visible pane. The fit check skips the hidden pane, but splitInto installs the 150px floor on it. Showing it later reveals a pane whose stored minimum is greater than its maximum. The split should validate any floor it installs, including on a hidden pane.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: floor validation uses visible panes while floor writes use both panes
- confidence: sure

## The wrapper loses the size hint that made its target visible
- where: src/store/wrap.ts:336 (splitInto)
- scenario: In a shelf container driven headlessly, give a pane a preferredSize of 240×160 and no natural measurement. It has a placement before the split. Split another pane onto it. The replacement group carries the target's placement bag but has no preferredSize, so shelf reports the entire new group as unplaced. The documented replacement of the target's slot should stay visible. stackNodes creates its wrapper the same way, while Store.split already carries the outer sizing hints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper copies placement without the slot's sizing hints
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

<!-- done: 4 findings, files read: 8 -->
