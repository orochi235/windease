## Flattening picks the row axis from the default host even when another host draws the target
- where: src/split/mode.ts:34 (resolveMode)
- scenario: Mount the same container in two hosts under the same strategy ID. The primary host filters out the target and maps that ID to a horizontal strip. The other host admits the target and maps the ID to a stack. Splitting the target in x uses the primary host's row and its wrapper filters, then adds a sibling under the stack instead of wrapping the target in an x strip. Strict admission independently selects the host that admits the target, so the mode and the geometry can come from different strategies.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: arrangement selection ignores host admission
- confidence: sure

## The headless strict fallback subtracts the pager bar from an already measured pane slot
- where: src/split/fit.ts:596 (flattenShortfall)
- scenario: Register a page strategy around a horizontal strip, put the target and new pane on its default assigned page, and supply the target's 240×80 pane slot without a rowSize or a recorded parent viewport. With a 30px page bar, a strict 60px height floor fits the 80px content area. The fallback feeds the pane slot to the full page strategy, which takes off its bar again and refuses the split at 50px. Inner strip padding is also retained when it is authored under inner, because the slot projection clears only outer padding.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: full wrapper layout used for an inner slot
- confidence: sure

## A measured strict flatten can push an existing sibling below its floor
- where: src/split/fit.ts:606 (flattenShortfall)
- scenario: A mounted 400×100 horizontal fill strip with crossAlign center draws two 200px-wide panes. The sibling has aspect 2 and a minimum height of 80px, so it starts at 100px tall. Split the other pane using its 200×100 slot and a 100px width floor, omitting rowSize. The two split panes fit their slot check and the full row draws all three at about 133px wide. The sibling is now about 67px tall. The measured fallback checks its presence only, so the split commits, while giving the same 400×100 viewport as rowSize rejects the sibling's floor regression.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: measured fallback checks sibling presence without checking floors
- confidence: sure

## Registering an unchanged strip copy disables the original slot budget for a measured flatten
- where: src/split/fit.ts:577 (flattenShortfall)
- scenario: Start with a measured 400px horizontal fill row with two 200px panes. Split one using strict.size.w = 200 and strict.minSize.w = 120, without rowSize. With stripStrategy registered directly the call refuses because the two split panes need 240px. With an ordinary strategy registration using { ...stripStrategy }, the layout is identical but the slot check is skipped because the implementation is classified as registered. The whole row gives all three panes about 133px and the call commits, borrowing space from the sibling without rowSize.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: slot budget delegated only when the registered row lacks a viewport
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
