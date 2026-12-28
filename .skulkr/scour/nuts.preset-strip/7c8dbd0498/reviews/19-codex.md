## Preset loading can give initial focus to a grid pane that is never drawn
- where: src/nuts/preset.ts:300 (presetToStore)
- scenario: Load a preset with a grid root configured as `{ cols: 1, rows: 1 }`, two ordinary panes in order A then B, and `data.initialFocus: 'B'`. The preset's preflight checks lifecycle, stack selection, and strip capacity, so it accepts B. The loader then calls `focusNode`, which checks lifecycle and gives B focus, while the grid places A and leaves B unplaced. Initial focus should reject B before the store is changed, as it does for the same situation in a capped strip.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: initial focus preflight skips grid placement
- confidence: sure

## Properties merges distinct fractional config values into a single displayed value
- where: src/nuts/preset.ts:496 (formatValue)
- scenario: Give two strips gaps of 0.125 and 0.13 pixels, for example in a preset with fractional CSS pixel spacing. The property row shows only `gap 0.13` because the code rounds both values before putting them in a set. The layout uses different gaps, so the row should show both values.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: deduplication after lossy rounding
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/turned-frame.ts

<!-- done: 2 findings, files read: 2 -->
