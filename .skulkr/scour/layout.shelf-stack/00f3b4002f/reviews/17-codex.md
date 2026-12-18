## Destroy bury bypasses the parent's arrange lock in the headless API
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: Arm a destroy seam between two strip panes, then lock the strip with `lock.arrange` before the headless host calls `commitBury`. The helper unregisters the victim because `unregisterNode` checks destroy permissions only. The same arrange lock refuses a hide bury and refuses the React destroy gesture. The headless destroy commit should refuse it too.
- evidence: read
- severity: medium
- size: line
- cause: destroy returns before the arrange check
- confidence: sure

## A pending hide bury restores sizes onto replacement panes that reuse captured IDs
- where: src/layout/seam-bury.ts:213 (commitBury)
- scenario: A headless host captures the seam, resizes sibling B, and records B in `written`. Before release the app unregisters B and registers a new pane with the same ID under the same parent and its own size. Releasing a hide bury against A restores old B's size and share onto the replacement B. The restore should apply only to the pane incarnation captured at gesture start.
- evidence: read
- severity: medium
- size: design
- cause: capture keys identify IDs without lifecycle identity
- confidence: sure

## Rotated shelf items feed their swapped footprint back as their natural size
- where: src/layout/shelf.ts:129 (layout)
- scenario: Render a shelf in a React Container with `rotate: true` in a 100px-wide viewport. A height-by-content pane with preferred size 120 × 30 starts turned in a 30 × 120 footprint. The result carries only the rotation channel, so the built-in measurement wrapper wraps its contents at 30px and reports 30px as its natural width. Shelf then treats that width as upright and stops reserving the turned footprint. The measurement needs the original 120px wrapping width while the placement reserves 30px across.
- evidence: read
- severity: medium
- fix: src/layout/skyline.ts, src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: quarter-turn footprint and measurement box share a width
- confidence: sure

## Skyline measures initially withheld text at the viewport width and can keep it offscreen
- where: src/layout/skyline.ts:139 (layout)
- scenario: In a 300 × 100 bounded skyline, a 100 × 100 card takes the left side and a height-by-content pane with preferred size 100 × 120 is withheld before measurement. Its actual text needs only 60px at 100px wide and would fit beside the card. Skyline returns no wrapping width, so the React probe uses the full 300px viewport width. The next layout sees a 300px-wide natural item that can only go below the card and withholds it again. The probe should use the pane's 100px width, as it does in shelf.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: function
- cause: no wrapping-width hint for withheld children
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 5 -->
