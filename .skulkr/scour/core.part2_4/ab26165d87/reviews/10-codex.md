## Equal-score ceiling fits can discard proportional widths in unrelated rows
- where: src/workspace-sizes.ts:118 (solveSizes)
- scenario: Put two independent horizontal rows in one workspace. In the first, two unlocked sidebars saved at 100px flank a flexible center that needs the sidebars to supply 400px together. Arranged alone they draw at 200px each. In the second, an unlocked sidebar saved at 0px is the only root that can grow to meet its center's ceiling. The fast pass skips that zero-sized sidebar because there is more than one group, and sends both rows to the fallback. The fallback minimizes total distance from the original 100px widths and treats a 300px/100px split as equivalent to 200px/200px. Adding the independent row can therefore move the first row's seams even though its budget and saved proportions did not change.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: ceiling fallback includes disconnected groups
- confidence: sure

## Unregistering a hidden neighbor drops the survivor's fill state
- where: src/workspace.ts:330 (workspaceSizing)
- scenario: A headless workspace host sizes a sidebar at 260px, hides its only neighbor, and uses the reported fill flag to let the sidebar take the full row. It then unregisters the hidden neighbor while its workspace declaration still names that root. A lifecycle-only destroy keeps the fill flag, as covered by the workspace test. Unregistering removes the record and skips the seam entirely, dropping the fill flag even though the sidebar still has the room to itself.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: absent endpoint skips hidden-neighbor accounting
- confidence: sure

## A minimum width promotes a zero-saved sidebar into the first growth tier
- where: src/workspace.ts:409 (drawnSizes)
- scenario: Two sidebars flank a center whose ceiling leaves 300px for them. One is saved at 100px and can grow to 300px. The other was saved at 0px before its contents began requiring a 100px floor. Both draw at 150px because the solver uses the floor-clamped 100px as that sidebar's saved size. The latter should draw at its 100px floor while the first grows to 200px, following the documented rule that a sidebar saved at zero takes only room the others cannot take.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts, src/workspace-ceilings.ts
- size: function
- cause: clamped starting size doubles as saved-size priority
- confidence: sure

## A dispatch guard can approve one resize target and write to another
- where: src/workspace.ts:902 (dispatchWorkspaceSeam)
- scenario: A headless host's guard approves a drag that sizes the left root, then synchronously refreshes its mutable seam list so the same boundary sizes the right root. Both root identities are unchanged. The second live lookup picks up the new target and dispatch writes the right root's width without asking the guard to approve it. The boundary ID should stay stable, but the approved resize target must still match the write.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: guard revalidation compares endpoint identities only
- confidence: sure

## Files read
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 2 -->
