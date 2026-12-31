## A strict wrap can reject a replacement that fits beside measured content
- where: src/split/fit.ts:235 (holderLayout)
- scenario: In a mounted 100px horizontal strip with `overflowMode: 'unplaced'` and no gap, give the first content-sized pane a preferred width of 80px and a measured width of 20px. Give the second content-sized pane no preferred width and a measured width of 80px. Both are drawn. Strictly split the second pane vertically, passing its slot size and omitting the optional `naturalSizes` map. The before check simulates widths of 80px and 0px and sees the target. Slot capture preserves the target's 80px measurement as the wrapper's preferred width, so the after check simulates two 80px panes and falsely reports that the wrapper is withheld. The renderer still measures the first pane at 20px and has room for the wrapper.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: the holder placement check discards renderer measurements that slot capture uses
- confidence: sure

## A strict split rejects a collapsed pane when the registered strip delegates to the built-in strip
- where: src/split/fit.ts:114 (customShortfall)
- scenario: Mount a root with an empty child container whose minimum width is 100px and a collapse policy that holds it at 24px. Reconfigure the root with a strict horizontal split in a roomy viewport and omit `strict.minSize`. The built-in strip admits the split because the collapse policy controls the held width. Registering a strip strategy that spreads the built-in and delegates its layout to the same built-in function makes the same 24px result fail admission against the child's 100px open minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom layout validation uses raw minimums for collapsed placements
- confidence: sure

## A strict flatten can accept undersized panes from a registered row
- where: src/split/fit.ts:415 (flattenShortfall)
- scenario: Mount a horizontal strip override that delegates to strip with each pane's width capped at 40px, such as a row that limits icon tile widths. Split a 40px pane with `strict.size.w: 40` and a requested minimum of 20px. If the override lays both resulting panes at 15px when the row gains a pane, the split still commits as long as both IDs remain placed. Without `rowSize`, the check runs a built-in strip in the old slot and consults the real row only for missing IDs, so neither 15px result is checked against the 20px floor.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: the original-slot path checks only placement presence in the actual row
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

<!-- done: 3 findings, files read: 8 -->
