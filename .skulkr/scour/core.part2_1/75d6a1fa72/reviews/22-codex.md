## Flattening a config can drop a newly declared desktop setting
- where: src/reconcile.ts:389 (scopedConfigPatch)
- scenario: Use desktopStrategy(gridStrategy) with a declaration of { inner: { resizable: true } }. Change the grid's live inner resizable to false through updateContainerConfig, then render { resizable: true }. The unchanged grid declaration preserves its live false. Because outerOwns overlooks the new outer declaration, reconciliation discards the desktop's new true and writes false as the flat value. The desktop should enable window resize handles while the grid keeps its live setting.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shared option ownership ignores new outer declarations
- confidence: sure

## Placement docs promise a size reset for a split that flattens
- where: src/node.ts:179 (MembershipCap)
- scenario: Give a pane a fixed width via patchPlacement, then split it horizontally inside a horizontal strip. The matching-axis split uses applyFlatten, which only registers, orders, and shows the new siblings. The original pane keeps its fixed width, although the placement documentation says splitting clears the size under the old parent. That description applies when a wrapper takes over the slot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wrapper behavior documented for all split modes
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts

<!-- done: 2 findings, files read: 8 -->
