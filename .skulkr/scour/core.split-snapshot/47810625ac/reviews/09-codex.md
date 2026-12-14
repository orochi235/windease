## Strict grid splits ignore the sizes of configured tracks
- where: src/split-fit.ts:75 (gridShortfall)
- scenario: Wrap a pane in a two-column grid with tracks.cols set to [40, 160], a 200px-wide slot, and strict.minSize.w of 80. The check budgets two 80px columns and approves the split, but the first pane gets the configured 40px track and violates its floor. Strict admission should refuse before wrapping.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: uniform cell math used for tracked grids
- confidence: sure

## Strict grid reconfiguration can accept a spanning pane the grid will discard
- where: src/split.ts:455 (assertSplitFits)
- scenario: Reconfigure a root with one visible child whose placement spans two rows and whose minimum height is 100px. Add a pane with a two-column grid in overflowMode 'unplaced', giving it 120px of height and no gap. Tiling reserves both children and the checker allows two 50px rows. The layout computes a 100px floor per row, keeps one row, and discards the spanning child. Strict admission should reject a split that will discard that child.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: admission checks cell reservations before pixel overflow filtering
- confidence: sure

## Strict two-axis root splits can leave both columns below their pane floors
- where: src/split.ts:426 (assertSplitFits)
- scenario: Split a 300px-wide root into two columns while it retains a visible child with preferred width 240px and no minimum. Give the new panes an 80px width floor and use the default fill. Admission budgets 160px for the columns and zero for the retained child, but the outer strip gives the preferred-width child 240px and each unhinted column 30px. The check should account for the actual column widths before reconfiguring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: actual column measurement runs only with fill disabled
- confidence: sure

## Strict root splits accept a zoom that withholds the new panes
- where: src/split.ts:508 (assertSplitFits)
- scenario: Split a strip root whose config already zooms a visible child, with enough room for the existing and new panes' floors. The reconfigure branch passes and preserves zoom, so the new pane is unplaced. The same check rejects an active zoom in flatten mode. Strict root reconfiguration should also account for which panes the resulting zoom displays.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom admission check is confined to flatten mode
- confidence: sure

## Strict strip admission can approve a pane that pixel overflow will withhold
- where: src/split.ts:516 (assertSplitFits)
- scenario: Wrap an existing pane with preferred width 120px in a 150px-wide x split using overflowMode 'unplaced', with a strict width floor of 50px per pane. The floor check approves 100px, but strip admits the first pane at 120px and withholds the new 50px pane. Flattening into the same overflow mode or splitting into a new strip with splitInto likewise budgets floors without checking which panes the strip will admit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: floor sum ignores the strip's intrinsic-size admission
- confidence: sure

## Strict strip splits can draw a shaped pane below its cross-axis floor
- where: src/split.ts:516 (assertSplitFits)
- scenario: Wrap a pane with aspect 4 in a 200px by 100px x split, with crossAlign 'center' and strict minimum size 80px by 60px. The row check approves it and the equal-width layout gives the original pane 100px of width, but its aspect produces a height of 25px. Strict admission should refuse when the resulting cross-axis size undershoots the floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis admission assumes every pane stretches
- confidence: sure

## A sole survivor keeps an inner pin when its wrapper was unpinned
- where: src/split.ts:793 (unsplitNode)
- scenario: Pin a group's only child inside the group, leave the group unpinned in its parent, then unsplit it. The batch move carries the pin and rewrites its index in the outer order. Slot restoration has no inherited pin to apply, so the survivor stays pinned in the outer container and later reorders route around it. The survivor should inherit the wrapper's unpinned slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inner pin survives the move when the inherited pin is absent
- confidence: sure

## Registration listeners can interrupt a split after its first mutation
- where: src/split.ts:556 (splitNode)
- scenario: A host removes a newly registered group in a synchronous node.registered listener, for example when it no longer has a renderer for that group. During a strict wrap, the split has already raised the target's hints and permits the listener's unregister. applyWrap then calls showNode on the absent group and throws, leaving the raised hints behind. The split should protect its in-flight structural changes from synchronous listener mutations as moveNode does.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: structural guard checks entry without covering the composite operation
- confidence: sure

## Strict root splits budget the uncapped width of retained fixed panes
- where: src/split.ts:349 (retainedFloors)
- scenario: A retained strip child has placement.size.w of 200px and hints.maxSize.w of 100px. Reconfigure its 180px-wide root with one new pane whose strict width floor is 80px. The checker budgets 280px and refuses, although strip caps the retained extent at 100px and leaves 80px for the new pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed extent is budgeted before applying the pane's ceiling
- confidence: sure

## Files read

src/split-fit.ts  
src/split-types.ts  
src/split.ts

`src/snapshot.ts` is absent from frozen commit `901abb43d6c674b4184e196cc54da3bf32509563`.

<!-- done: 9 findings, files read: 3 -->
