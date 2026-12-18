## A nested desktop loses its own controls conflict when it has inner options
- where: src/layout/desktop-controls.ts:69 (withControlConflicts)
- scenario: Configure `desktopStrategy(desktopStrategy())` with `{ controls: ['zoom'], minimizable: true, inner: {} }`. The outer desktop uses the controls list and ignores its own shorthand, but the checker emits no warning. The same outer options are diagnosed without `inner`.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: a flat-forwarded conflict is mistaken for an unconditional outer conflict
- confidence: sure

## Warp flags valid flat options for a custom icon strategy
- where: src/layout/config-check.ts:297 (inheritSharedFlatFields)
- scenario: Wrap `desktopStrategy(customIcons)` in `warp(..., [bow(0.4)])`, where `customIcons` reads a flat `iconSpacing` option and declares no config schema. Desktop forwards the option and its unwrapped checker accepts it. Warp's checker reports it as unknown even though layout still uses it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: copying shared field checks drops the untyped flat inner marker
- confidence: sure

## Readable inner config getters escape value validation
- where: src/layout/config-check.ts:342 (checkKeys)
- scenario: Follow the class-based inner options example in `src/layout/config-check.test.ts`, with a prototype getter `get cols() { return 0; }` on `desktopStrategy(columnStrategy)`'s inner options. Column reads the getter and falls back to automatic sizing because 0 is invalid. The checker reports no range problem, whereas an own `cols: 0` receives a diagnostic. Conflict checking already reads declared getters through ordinary property access.
- evidence: read
- severity: low
- fix:
- size: function
- cause: field validation enumerates own fields while strategy and conflict reads include inherited fields
- confidence: sure

## Title buttons can cover the entire north resize handle
- where: src/layout/desktop-controls.ts:247 (controlAffordances)
- scenario: Render a 20×40 window with `handleSize: 10`, `edgeSize: 10`, `resizable: ['n']`, `controls: ['close', 'zoom']`, drag off, and `affordanceHitPad={0}`. The north resize handle is the full 20×10 title band. The fallback puts two 10×10 buttons over that same band. The rendered controls take the entire pointer target from the enabled resize edge.
- evidence: read
- severity: low
- fix: src/layout/desktop/resize.ts
- size: function
- cause: the fallback gives controls the entire north edge when no clear title band remains
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
