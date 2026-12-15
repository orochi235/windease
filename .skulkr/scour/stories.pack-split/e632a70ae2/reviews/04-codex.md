## A preset consisting of one root leaf throws in the generated JSX
- where: src/react/stories/presetCode.tsx:58 (presetElement)
- scenario: Use a preset whose mechanics is a single titled, focusable pane, for example `{ id: 'editor', meta: { title: 'Editor' } }`. The preset format infers membership only for nodes with parents, and `presetToStore` creates this as a visible root. The generated element and JSX listing emit a root `Panel` with no parent, which throws on mount.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unconditional leaf-to-Panel mapping
- confidence: sure

## The Excel Mechanics and Data listings cannot be loaded together
- where: src/react/stories/presetCode.tsx:132 (literal)
- scenario: Copy the Mechanics and Data listings from the `excel-frozen-panes` story into the corresponding preset fields. Mechanics retains eight of the 300 cells while Data retains the title record for every cell. Even with the omission comment left intact, `presetTree` throws on the first title whose cell was removed, so the two displayed halves cannot build even the abbreviated example.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent array elision leaves unresolved data keys
- confidence: sure

## A saved pin can throw when mounted from the abbreviated JSX listing
- where: src/react/stories/presetCode.tsx:91 (presetJsx)
- scenario: Take a strip preset with nine panes and pin the ninth in its current slot at index 8. The full element tree can register the pane in that slot. The default JSX listing keeps the first seven and the last, retaining `pinned={8}` on that last pane. Mounting the listing gives the parent eight children, so the pin reconcile raises `PinIndexError` instead of showing a shortened example.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sibling elision preserves original absolute pin indices
- confidence: sure

## Preset listings lose an own property named __proto__
- where: src/react/stories/presetCode.tsx:144 (literal)
- scenario: Give an imported preset pane the string ID `__proto__` and supply its title using `titles({ ['__proto__']: 'Editor' })`. That helper creates an own key which `presetTree` reads. The displayed Data literal emits `nodes: { __proto__: { meta: { title: 'Editor' } } }`. In a JS object literal that syntax sets the prototype and creates no own key, so recreating the preset from the listing silently loses the title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: object literal prototype setter syntax
- confidence: sure

## The scrollable code panel has no explicit keyboard tab stop
- where: src/react/stories/presetCode.tsx:215 (PresetCode)
- scenario: Switch to the JSX or Data tab on the Excel story using the keyboard. The panel clips the listing to a scrollable 560-pixel region and contains only static text. In browsers that require an explicit focus target for scroll regions, Tab moves past the panel and keyboard scrolling cannot reach the remaining code.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: static tabpanel is not explicitly focusable
- confidence: likely

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts
<!-- done: 5 findings, files read: 3 -->
