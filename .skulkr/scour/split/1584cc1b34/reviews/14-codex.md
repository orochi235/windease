## Strict root reconfiguration can commit without a registered layout strategy
- where: src/split/fit.ts:104 (customLayout)
- scenario: Mount a grid root with a measured ContainerHost whose registry contains grid alone. Strictly split the root along x with ordinary floors and ample room. The root switches to strip, the lookup fails, and admission falls back to the built-in strip. The host draws zero panes because its registry has no strip. Strict admission should reject a split whose renderer cannot place any new pane.
- evidence: read
- severity: medium
- size: function
- cause: missing renderer strategy treated as a built-in match
- confidence: sure

## Strict flatten ignores the measured row's undersized placements without rowSize
- where: src/split/fit.ts:421 (flattenShortfall)
- scenario: Mount a custom row at 400px. It gives two panes 200px each and reserves a 190px sidebar when it has three panes, leaving 70px per pane. Split one along x with strict.size set to its old slot and an 80px floor. The synthetic strip fits both split panes into 200px. Admission then sees both IDs in the measured row and commits even though their actual widths are below 80px.
- evidence: read
- severity: medium
- size: function
- cause: measured geometry discarded after the slot fit check
- confidence: sure

## Registering a strip delegate changes how strict splits treat collapsed panes
- where: src/split/fit.ts:114 (customShortfall)
- scenario: Reconfigure a root into a horizontal strip that retains an empty child container with a 100px width floor and a policy hold of 24px. Give the new pane an 80px floor and a 200px viewport. The built-in strip admits the split and draws the retained pane at the 24px hold. Register a strip strategy that delegates to the same strip layout and it draws the same rectangles, but strict admission rejects the retained pane's 24px width against its expanded 100px floor.
- evidence: read
- severity: medium
- size: function
- cause: custom fit checks use expanded floors on held panes
- confidence: sure

## Strict wrap checks the old slot's size after the renderer gives the wrapper a smaller slot
- where: src/split/fit.ts:254 (assertReplacementDrawn)
- scenario: Mount a custom strategy under its own ID that reserves a 300px slot for a standalone pane and a 120px slot for a child group, based on its item kind. Split the standalone pane along x with strict.size from its 300px placement and a 100px width floor. The host still places the replacement, so the check passes. Admission then simulates the wrapper at 300px although its two children will have only 120px between them in the settled tree. The wrapper has visible children and no collapse policy is involved.
- evidence: read
- severity: medium
- size: function
- cause: measured replacement rectangle reduced to a presence check
- confidence: sure

## A carried zoom key vetoes a strict flatten even when the registered row draws every pane
- where: src/split/fit.ts:381 (flattenShortfall)
- scenario: Zoom a pane in a strip, then switch the parent to a registered custom row that allocates equal cells and has no zoom option. Store.setStrategy keeps the config, so the old zoom ID still names a visible child. Split with rowSize and a floor that fits in all three cells. Admission rejects it as a one-pane row before calling the custom strategy, although its renderer has no such restriction.
- evidence: read
- severity: low
- size: function
- cause: built-in zoom interpreted before consulting the registered strategy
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

<!-- done: 5 findings, files read: 8 -->
