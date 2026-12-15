## Config diagnostics report an exclusive conflict with an independently ignored key
- where: src/layout/config-check.ts:340 (checkKeys)
- scenario: A custom strategy declares `cols` and `columnWidth` exclusive and ignores `columnWidth` when `preset` supplies the width. Checking `{ cols: 3, columnWidth: 100, preset: 'compact' }` correctly reports that the preset overrides `columnWidth`, then asks the host to choose between `cols` and `columnWidth`. In this configuration the strategy reads `cols` and the preset, so the second diagnostic incorrectly asks the host to change a working configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: exclusive test counts inactive members
- confidence: sure

## Title controls cover side resize handles when the matching corner is disabled
- where: src/layout/desktop-controls.ts:184 (controlAffordances)
- scenario: Give a 200×100 window `resize: ['e']`, `controls: ['close']`, and a 24px title band. The east handle runs the full height. The two control candidates tie at 24px, and the selected candidate reserves zero inset because there is no northeast corner. The close box overlaps the top of the east handle. The mirror case occurs with `resize: ['w']` and `controlsSide: 'start'`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: upper candidate reserves corner widths only
- confidence: sure

## Title controls cover bottom resize handles on short windows
- where: src/layout/desktop-controls.ts:177 (controlAffordances)
- scenario: Give a toolbar-sized 200×20 window a 24px title band, `resize: ['s']`, and `controls: ['close']`. The close box fills the last 20px of the title band down to the bottom edge and overlaps the south resize handle. Control placement should account for the south edge when it enters the title band.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: control geometry omits lower resize handles
- confidence: sure

## Dragging a shaded zoomed window loses the vertical pointer grip
- where: src/layout/desktop-controls.ts:325 (unzoomForDrag)
- scenario: Zoom a window, minimize it to a 16px shade, then start a title drag 12px below its top with `handleSize: 32` and an original window height over 32px. The drag restores the original size but leaves `minimized` set, so the actual band stays 16px high. The restored offset is calculated as 24px, putting the pointer 8px below the shade instead of keeping the 12px grip.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restored grip uses unshaded band height
- confidence: sure

## Desktop config diagnostics disagree with layout about class-backed inner options
- where: src/layout/config-check.ts:267 (checkKeys)
- scenario: Use `desktopStrategy(columnStrategy)` with flat `cols: 3` and `inner: new Columns()`, where `class Columns { cols = 2 }`. Layout's `innerConfig` accepts the instance and uses two columns. The checker rejects the instance as a nested object and suppresses the diagnostic that the flat count is ignored. Class-backed bags with own enumerable options are already supported by the checker for top-level config.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: checker and wrapper use different option-bag rules
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from frozen commit `0f39d57bdb5c4ad8bc98a87fef0a7a713084d76c`. Commit `40c1a998` split it into `src/layout/desktop/`.

<!-- done: 5 findings, files read: 5 -->
