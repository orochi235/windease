## Wrapping a quarter-turned pane can shrink its reserved outer slot

- where: src/split-fit.ts:40 (replacementSizingHints)
- scenario: An x-strip has ample width and a pane with preferredSize 200×100, minSize 150×40 and turn 90°. The strip reserves 150px for it because the 100px turned preferred width is floored at 150px. Split the pane vertically. The upright wrapper inherits a 100px preferred width and a 40px minimum width, so the original 150px outer slot shrinks to 100px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotates a minimum the parent strip already applies in slot coordinates
- confidence: sure

## Strict reconfiguration treats deleted grid caps as present in the projected config

- where: src/split.ts:679 (assertSplitFits)
- scenario: A root collapse policy uses Object.hasOwn(parent.config, 'maxRows') to distinguish explicitly capped layouts. Reconfigure a grid root with maxRows into one with maxItems and a strict size. Admission passes the policy a config with maxRows present and undefined. The store deletes that key in updateContainerConfig, so the same policy can return a different extent after commit and invalidate the fit decision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object spread used in place of the store's config merge-patch semantics
- confidence: sure

## Strict flatten can admit a new pane the full strip withholds

- where: src/split.ts:777 (assertSplitFits)
- scenario: In a 200px x-strip with overflowMode 'unplaced', A and B each have a fixed width of 100px and C has a fixed width of 100px but is withheld. Hide B, which exposes C. Split B along x using its last laid-out width of 100px and a strict width floor of 50px. The isolated check fits the new pane, but the committed strip already spends 200px on A and C. With A and C pinned to their current slots, the new pane is withheld regardless of insertion order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checks pixel capacity against a former slot without checking the full row
- confidence: sure

## Zero collapse bypasses an explicit strict floor that a one-pixel collapse enforces

- where: src/split.ts:442 (stripFloor)
- scenario: Vertically split a visible empty container with strict.minSize.h set to 60 and enough total space. If the collapse policy returns 1px for that container in its new parent, the split refuses it for falling below 60px. If the same policy returns 0px, the split succeeds and commits the explicit 60px minimum on a pane laid out at zero height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-extent shortcut also waives the explicitly requested floor
- confidence: sure

## Strict admission gives collapse policies a missing wrapper record

- where: src/split.ts:413 (proposedPane)
- scenario: A collapse policy reads getNode(parentId).container.childOrder and collapses an empty tool tray to 24px when it has a sibling. Vertically wrap a visible empty tray with a new panel, with a strict height floor of 80px. Admission supplies the prospective parent ID and config, but getNode(parentId) returns undefined because the wrapper has not been registered. The policy leaves the tray open in the check, then holds it at 24px after the split commits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: prospective parent ID and config are supplied without the prospective parent record
- confidence: sure

## A destroyed pane can still be split into siblings

- where: src/split.ts:90 (validateSplit)
- scenario: Send 'destroy' to a registered pane's lifecycle machine while its parent is an x-strip. The store observes the transition but retains the registered record and its child-order entry. Calling split on that destroyed ID with direction 'x' passes existence validation and shows a new sibling. A destroyed target should be refused, as splitInto refuses destroyed wrap targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: validation checks record existence and ignores terminal lifecycle state
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts

<!-- done: 6 findings, files read: 5 -->
