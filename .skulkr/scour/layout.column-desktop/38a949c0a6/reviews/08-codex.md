## Column warns that a count it ignores overrides the active options
- where: src/layout/column.ts:81 (columnStrategy.configConflicts)
- scenario: A responsive config passes `{ cols: 0, columnWidth: 100, justify: 'end' }` when no fixed count applies. The layout deliberately ignores counts below one, uses 100px columns, and end-aligns them. The checker calls the count and width mutually exclusive and claims justify is ignored, even though both settings are active.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict activation checks the primitive type without the layout's count constraint
- confidence: sure

## Conflict checking misses literal dotted config keys that field checking accepts
- where: src/layout/config-check.ts:147 (hasValidValue)
- scenario: A custom strategy declares a flat spec with `'grid.cols': 'number'` and `'grid.columnWidth': 'number'` and an exclusive conflict using those exact keys. A host supplies both as flat numeric config properties. The field checker accepts both names via exact lookup, but the conflict checker looks for a nested `grid` object and reports no conflict. It should recognize the declared flat keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dot paths take precedence over exact spec keys during conflict lookup
- confidence: sure

## Desktop title controls can cover the entire pointer drag handle
- where: src/layout/desktop-controls.ts:160 (controlAffordances)
- scenario: Give a 66px-wide window the default 22px handle, `drag: true`, and controls `['close', 'minimize', 'zoom']`. Three 22px buttons cover the full 66×22 title band. The React adapter renders the buttons above the same-depth drag handle, leaving only the hit padding outside the band to grab. With `affordanceHitPad={0}`, pointer dragging is unavailable. The rendered controls need to leave a usable drag area inside the band.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: control sizing budgets the entire draggable band to click targets
- confidence: sure

## Dragging a zoomed short window can restore its title band above the pointer
- where: src/layout/desktop-controls.ts:257 (unzoomForDrag)
- scenario: A zoomed window with the default 22px title band had a pre-zoom height of 12px. Grab its band 18px from the top and drag diagonally. The restore code preserves the horizontal grip fraction but leaves the vertical offset at 18px, placing the pointer 6px below the entire restored window. A drag that permits vertical motion should keep the grip on the restored band.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restore adjusts horizontal grip position only
- confidence: sure

The frozen commit `99c2b28b5031bd1592b0b5ce78e022255cd7de3f` has no `src/layout/desktop.ts`. The modules under `src/layout/desktop/` supplied caller context for the listed files.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 5 -->
