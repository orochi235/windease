## A title-bar control overlaps a side-only resize edge
- where: src/layout/desktop-controls.ts:184 (controlAffordances)
- scenario: Set `controls: ['close']`, `controlsSide: 'start'`, and `resizable: ['w']` on a 150px-wide window. The between-corners candidate has no corner inset and wins the tie against the inset candidate, placing Close over the first 6px of the live west resize edge. Both affordances claim that area. Close should start inside the resize edge so both targets remain usable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: between-corners candidate excludes corners but overlooks side edges that reach the top
- confidence: sure

## Dragging a short shade after zoom can put its title band above the pointer
- where: src/layout/desktop-controls.ts:325 (unzoomForDrag)
- scenario: With `drag: true`, `controls: ['minimize', 'zoom']`, and `shadeHeight: 10`, zoom a window with a 100px pre-zoom height, minimize it to a shade, then drag from 8px below the shade's top. Unzoom offsets the shade's top by 17.6px from the pointer using the default 22px handle, even though the shade remains 10px tall. The grab should remain 8px into the shade.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restored grip uses full window height while the visible window remains shaded
- confidence: sure

## Controls on a short window cover its bottom resize edge
- where: src/layout/desktop-controls.ts:176 (controlAffordances)
- scenario: A desktop window is 150×18px with `resizable: ['s']` and `controls: ['close']`. Its title band takes all 18px and the Close box also takes all 18px vertically, covering 6px of the live south resize edge across the button's width. The control should fit above the resize target.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: controls receive only north and side resize geometry
- confidence: sure

## Config validation skips nested keys in ordinary objects from another realm
- where: src/layout/config-check.ts:141 (isPlainObject)
- scenario: An app uses a same-origin iframe to supply a plain desktop icon-grid config such as `inner: { cols: 3, gpa: 8 }`. The nested config is passed through to grid by `innerConfig`, but the checker calls it a non-plain object because its prototype is the iframe's Object.prototype. It should accept the object and diagnose the misspelled `inner.gpa` key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plain-object test compares against only the current realm's Object.prototype
- confidence: sure

<!-- src/layout/desktop.ts is absent from the frozen commit 0f39d57bdb5c4ad8bc98a87fef0a7a713084d76c. The desktop directory was consulted for call context. -->

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 5 -->
