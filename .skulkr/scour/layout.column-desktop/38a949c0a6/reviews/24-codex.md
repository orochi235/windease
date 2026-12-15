## A single explicit grid cell allocates storage for every preceding row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: An editable grid with 1,024 columns and no row cap restores a single child at cell `{ col: 0, row: 1_000_000 }` from a large sheet. The ordinary explicit-cell reservation allocates a zero-filled 128 MB buffer, although only one cell is occupied. A larger sheet can exhaust memory before layout can return that child's rectangle. Storage should scale with occupied rows or blocks when the grid admits sparse explicit cells.
- evidence: read
- severity: medium
- fix: src/layout/cell-packer.ts
- size: design
- cause: Dense row-major storage indexed by absolute row
- confidence: sure

## Zoom moves other windows whose position is locked
- where: src/layout/desktop-controls.ts:291 (dispatchControl)
- scenario: Two unpositioned windows A and B appear at (0, 0) and (24, 24) in a desktop with `cascade: 24`. Give B `lock.move` and click A's zoom control. Zoom sets both coordinates on A, removing it from the cascade, so B jumps to (0, 0). A zoom or restore should preserve the displayed position of move-locked siblings, as the desktop's drag, resize and depth paths already do when they change the cascade.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: Zoom proposals bypass cascade holds
- confidence: sure

## An exclusive config group can report a key as conflicting with itself
- where: src/layout/config-check.ts:418 (checkKeys)
- scenario: A custom strategy combines the exclusive members supplied by two presets, producing `keys: ['cols', 'columnWidth', 'cols']`. With only `{ cols: 3 }` configured, the checker reports "'cols' and 'cols' are mutually exclusive — set one". The group should require at least two distinct active keys before reporting a conflict.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: line
- cause: Exclusive conflict cardinality counts duplicate members
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the frozen commit.

<!-- done: 3 findings, files read: 5 -->
