## Strict splits validate the old slot size even when the rendered replacement is smaller
- where: src/split/fit.ts:357 (assertReplacementDrawn)
- scenario: A measured parent uses the supported custom layout strategy API to give panels a 200×200 rect and groups a 200×80 rect. Split a visible panel vertically into a group using its actual 200×200 size and a 60px height floor per pane. The replacement is present, so validation uses the original 200px and commits. The rendered split has only 80px for 120px of required pane height. The strict check should use the measured replacement extent when the renderer supplies one. This is a visible group whose extent the parent strategy chooses directly, with no collapse policy involved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement placement extent discarded
- confidence: sure

## Slot-only strict admission charges nested strip padding twice
- where: src/split/row.ts:63 (layOutRow)
- scenario: Register floatingStrategy(stripStrategy) for a parent with options { inner: { axis: 'x', fill: true, padding: 20 } }. Before its host supplies a viewport, split a tiled child horizontally with strict.size 100×100 and a 50px width floor per pane. The fallback lays out just the two panes in the existing 100px slot, but clears only top-level padding. The inner strip still removes 40px and the split throws NoSpaceError. The parent already accounted for its outer padding when assigning the slot. The two 50px panes fit inside that slot.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: slot options patched at the outer wrapper
- confidence: sure

## Slot-budget strict flattening can squeeze a drawn sibling below its floor
- where: src/split/fit.ts:606 (flattenShortfall)
- scenario: In a measured 400×200 horizontal fill strip with crossAlign 'center', two automatic siblings start at 200px wide. Give one sibling aspect 2 and a 90px height floor. It starts 100px high. Split the other sibling horizontally, passing its current size and small pane floors but omitting rowSize. The two split panes fit their original budget, and all three panes are still placed. The sibling's width falls to about 133px and its height to about 67px, yet the split commits. The known viewport makes it possible to protect the sibling's previously satisfied floor, as the full-row check already does.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: settled slot-budget check measures only split panes
- confidence: sure

## Strict splitInto checks a configured source wrapper without laying out its pane
- where: src/split/fit.ts:631 (assertSplitIntoFits)
- scenario: Use the configured source wrapper exercised in src/store.split-into.test.ts with a registered custom strategy that reserves 80px of vertical chrome and has no optional limits hook. Split horizontally into a 400×100 slot with a strict 60×60 pane floor. The source group has a 100px outer height, but its strategy gives the source child only 20px of height. Validation checks the child's membership and the outer group's rect, so it commits despite the source failing its floor. It should lay out the source wrapper at the rect given to it by the outer strip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested source geometry omitted
- confidence: sure

## Files read
src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts
src/split/row.ts
<!-- done: 4 findings, files read: 8 -->
