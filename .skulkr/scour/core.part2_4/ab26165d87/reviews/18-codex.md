## Ceiling fitting can pick a more disruptive stacked pane solely because it is first
- where: src/workspace-ceilings.ts:113 (fitCeilings)
- scenario: Two 100px panes P and Q stack on one side of a tall flexible root whose ceiling requires their track to reach 150px. P also borders a second flexible root from the other side, where P and a 100px sidebar can spend at most 200px together. The proportional proposal grows P and Q and violates the second budget. In the fallback, when P is the first supplier, the P branch grows it to 150px and shrinks the sidebar to 50px. The search stops at that full ceiling score without considering Q, which could grow to 150px with both P and the sidebar unchanged. This defeats the solver's stated secondary objective of minimizing movement from the floored sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: branch pruning compares only the primary objective
- confidence: sure

## Opening the locked sizing tier moves a locked sidebar farther than required
- where: src/workspace-ceilings.ts:44 (fitCeilings)
- scenario: A tall resize-locked sidebar L is saved at 100px and serves three flexible rows. The first row needs L alone to reach 150px. The second and third each need 300px in total from L plus their own unlocked 100px sidebar, and each unlocked sidebar can reach 200px. The fallback must open the locked tier for the first row. It then draws L at 200px and leaves both unlocked sidebars at 100px, since this changes 100px of width overall. The documented lock priority calls for L at 150px and the unlocked sidebars at 150px each, since they can take the remaining 50px per row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: distance objective gives locked and unlocked movement the same priority once the locked tier opens
- confidence: sure

## A seam omits other flexible panes resized by the same sidebar
- where: src/workspace.ts:747 (seamAffordance)
- scenario: Declare separate x seams from one tall fixed-width sidebar to the top and bottom flexible panes beside it. Drag the top handle 30px wider with both rows having room. Both flexible panes lose 30px of width, but the top affordance's public affects list contains only the sidebar and the top pane. A headless host using that list as documented to update the panes whose rectangles changed misses the bottom pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: affected panes are derived only from the declared pair
- confidence: sure

## Fixed margins skew the proportional split of saved sidebar widths
- where: src/workspace-sizes.ts:235 (shrink), src/workspace-sizes.ts:296 (raise)
- scenario: Two sidebars on opposite sides of a flexible pane are each saved at 100px. One has a fixed 100px outer margin and the other has none. When the center's floor leaves 240px for the sidebars and margins, the code scales margin-box widths of 200px and 100px to 160px and 80px before subtracting the margin. The result is 60px and 80px, instead of budgeting the fixed margin and splitting the remaining 140px in proportion to the equal saved widths. Ceiling growth also uses margin-box widths as the proportions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed outside space is included in the proportional weight
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
