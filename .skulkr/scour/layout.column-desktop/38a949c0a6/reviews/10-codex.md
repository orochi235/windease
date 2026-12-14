## Column config warns that justify is ignored when automatic column count is active
- where: src/layout/column.ts:81 (columnStrategy.configConflicts)
- scenario: Pass `{ cols: 0, columnWidth: 100, justify: 'end' }` to select automatic column count. The column count tests explicitly establish that `cols: 0` is ignored. At 350px wide the layout honors both the requested width and end justification, but the config checker reports that the column settings conflict and that justify is ignored.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict predicates use numeric type validity instead of the strategy's active-value test
- confidence: sure

## Config diagnostics report conflicts between settings the inner strategy never receives
- where: src/layout/config-check.ts:272 (checkKeys)
- scenario: Configure `desktopStrategy(columnStrategy)` with `{ cols: 3, columnWidth: 100, inner: { cols: 2 } }`. The icon layer receives only `inner`. The checker correctly marks the two flat keys ignored, then also reports them as mutually exclusive and tells the host to set one. Removing either flat key cannot resolve a conflict in the active configuration because neither is read.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: flat inner conflicts are applied without checking which config bag is active
- confidence: sure

## The published ignored-conflict example has the wrong API shape
- where: src/layout/config-check.ts:75 (ConfigConflict)
- scenario: Copy the `kind: 'ignored'` declaration from guide 7.10 into a custom strategy. It supplies a string in `when` and an array in `keys`, but the type requires a single `key` and a `when` array. TypeScript rejects it. A JavaScript caller gets no diagnostic for that rule because `checkKeys` reads the missing `key`.
- evidence: read
- severity: low
- fix: src/guide/07-10-config-spec.stories.mdx
- size: line
- cause: guide example uses an outdated conflict shape
- confidence: sure

## Restoring a zoomed and shaded window leaves it shaded
- where: src/layout/desktop-controls.ts:200 (dispatchControl)
- scenario: Enable zoom and minimize using the default shade mode. Zoom a window, minimize it, then press the control labeled “restore size.” Its pre-zoom size and position are restored, but the window remains shaded. The fresh zoom path clears `minimized` for the same shaded UI, and the documented second zoom press returns the window to its pre-zoom rect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the restore branch bypasses the unshade patch
- confidence: sure

## Conflicts on literal dotted config keys are silently skipped
- where: src/layout/config-check.ts:144 (hasValidValue)
- scenario: A custom strategy declares literal keys such as `'layout.width'` and `'layout.auto'` in its config spec and marks them exclusive. A host supplies both as flat keys with valid values. The field check accepts both using their literal names, but the conflict checker looks for a nested `layout` object and reports nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: field validation and conflict lookup interpret the same key differently
- confidence: sure

## Dragging a zoomed short window can leave the pointer outside the restored title band
- where: src/layout/desktop-controls.ts:255 (unzoomForDrag)
- scenario: Zoom a 16px-high toolbar window in a desktop with the default 22px drag band. Grab the enlarged band 20px below its top and drag on both axes. The window restores to 16px high, but the pointer remains 20px below its top and sits outside the restored window. The documented same-fraction behavior would put it about 14.5px below the top.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: unzoom preserves the horizontal grab fraction only
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent at the specified commit. Commit `40c1a99` split it into `src/layout/desktop/`.

<!-- done: 6 findings, files read: 5 -->
