## Padded shelf reports overflow even when the placed content fits
- where: src/layout/shelf.ts:88 (shelfStrategy.layout)
- scenario: Lay out one 100×90 item in a 120×100 shelf with padding 10 and default scroll mode. The inner pass reports 10px of vertical overflow against its 80px height. The outer pass moves the item to y=10, where its bottom is exactly 100, but forwards the 10px overflow. The public result describes overflow of the placed content and should omit it when the placed rect fits.
- evidence: read
- severity: low
- size: function
- cause: inner overflow reused after translating placements
- confidence: sure

## Changing an unrelated lock can prevent a custom seam from canceling
- where: src/layout/seam-bury.ts:261 (restoreSeam)
- scenario: A custom strip seam captures a row with a resize-locked third pane, then temporarily holds that pane at its drawn width while resizing the other two. The app adds a move lock to the third pane while keeping its resize lock. On cancel, the changed lock object makes restoreSeam treat the existing resize lock as newly taken. It returns false and leaves all the gesture's size writes in place. The added move lock does not forbid restoring the temporary size hold.
- evidence: read
- severity: low
- size: line
- cause: compares lock object identity instead of the resize permission
- confidence: sure

## A stack drops its tabs' maximum sizes when reporting limits to its parent
- where: src/layout/stack.ts:175 (stackStrategy.limits)
- scenario: Nest a stack with a 24px top header in a vertical strip and give each tab a maxSize.h of 200px. The stack reports no height cap, so the outer seam can grow the stack to 300px and the current tab is drawn at 276px. The limits contract says a seam outside the stack stops at the children's limits with chrome included, which is 224px here.
- evidence: read
- severity: medium
- size: function
- cause: stack limit aggregation only reports minimum sizes
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 3 findings, files read: 5 -->
