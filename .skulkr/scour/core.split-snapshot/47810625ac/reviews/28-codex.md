## Wrapping a turned pane changes its width beside a pixel-sized sibling
- where: src/split-fit.ts:39 (replacementSizingHints)
- scenario: In a 300px horizontal fill strip, give one child a preferred size of 120×60 and a 90° turn, and set its sibling's placement width to 100px. The turned child requests a 60px footprint even in a row with explicit pixel sizes. Split it vertically. The wrapper receives a 60px preferred width but loses the turn, so the strip's pixel sizing path ignores that preferred width and gives the wrapper the remaining 200px. The wrapper should inherit the 60px slot.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout/strip/row.ts
- size: design
- cause: the wrapper's ordinary preferred size loses the turned footprint's sizing priority
- confidence: sure

## Wrapping a turned pane can discard its centered cross extent
- where: src/split-fit.ts:42 (replacementSizingHints)
- scenario: In a horizontal strip with `crossAlign: 'center'` and 300px of height, give a pane a 200×100 preferred size and a 90° turn, without an explicit aspect. The turned box takes a centered 100×200 slot. A vertical split gives the wrapper the rotated preferred size, but without a turn or aspect the outer strip stretches it to the full 300px height. The replacement should keep the previous cross extent and alignment.
- evidence: read
- severity: medium
- size: function
- cause: the replacement transfers cross-axis shape only when the pane declares an aspect
- confidence: sure

## Strict split collapse callbacks see stale or missing parent records
- where: src/split.ts:413 (proposedPane)
- scenario: Set a collapse policy that returns a 24px extent for empty containers whose parent record has two children, reading the record with the callback's documented `getNode(parentId)`. Wrap an empty visible container with a new pane in a horizontal strict split in a 240px slot with an 80px minimum width. During preflight the new wrapper is absent from the record lookup, so the check admits the split. The live layout sees two children and draws the original container at 24px. Strict admission should use the same parent record and refuse the split.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: design
- cause: only the prospective parent's ID and config are projected
- confidence: sure

## Strict strip admission compares a turned pane’s drawing floor with its footprint cap
- where: src/split.ts:377 (checkedFloor)
- scenario: Split a visible pane into a horizontal wrapper in a 200×200 slot. The original has a 120×60 preferred size and minimum, a 90° turn, and a maximum of 60×200. The strip can reserve 60px of width for it and draw the full 120×60 box inside that slot, leaving room for the new pane. Strict preflight throws before simulating the layout because it compares the 120px drawing width directly with the 60px layout-width cap.
- evidence: read
- severity: medium
- size: function
- cause: the early floor check mixes drawing and layout coordinates
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts

<!-- done: 4 findings, files read: 5 -->
