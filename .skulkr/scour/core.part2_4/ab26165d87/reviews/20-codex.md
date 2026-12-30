## A required change to one locked sidebar can move a different locked sidebar that could stay put
- where: src/workspace-ceilings.ts:44 (fitCeilings)
- scenario: Two flexible rows each have a shared locked 50px sidebar and their own unlocked 50px sidebar, and each needs 50px more occupied width to meet its ceiling. A third row needs another 50px from its only sidebar, which is locked. Join that third sidebar to the first through a fourth flexible row with ample room. At the unlocked tier the first two rows can both fit by widening their own unlocked sidebars. When the third row forces the locked tier to open, the solver starts from the original widths and minimizes total displacement across all roots equally. Growing the first locked sidebar by 50px now costs less than growing the two unlocked ones by 50px each. The first locked sidebar moves even though the unlocked sidebars can make all the room its rows need.
- evidence: read
- severity: medium
- size: function
- cause: newly enabled tiers lose their priority in the displacement objective
- confidence: sure

## A zero-width sidebar in another row breaks an otherwise proportional split
- where: src/workspace-ceilings.ts:53 (fitCeilings)
- scenario: A flexible center has two 50px saved sidebars with room to grow and needs 150px of combined sidebar width to reach its ceiling. One sidebar also borders a second flexible center with ample room, opposite a third sidebar saved at zero. That third sidebar borders a third flexible center whose ceiling requires it to widen. The proportional pass gives the original sidebars 75px each but cannot widen the zero-saved sidebar, so the connected component falls back to the solver. The fallback has only total distance from the saved sizes as its secondary objective. Its simplex can allocate the original row's entire 50px increase to one sidebar, ending at 100px and 50px, even though 75px each still works after widening the third sidebar.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts
- size: design
- cause: fallback replaces proportional sizing with an objective indifferent to the split
- confidence: sure

## A fixed-width sidebar cannot be hidden by an overshoot at its floor
- where: src/workspace.ts:753 (seamAffordance)
- scenario: Give a sidebar a 200px minimum and maximum, and put it next to a 600px flexible root with a 100px minimum. Declare the seam with overshoot hide. The sidebar is at its floor and the center has ample room, so the seam advertises the sidebar as its hide target and commit validation would accept it. But the seam marks both bounds reached because its interval is exactly 200px. The shared overshoot reducer interprets both flags as a shortage of room and drops every push, so this sidebar never arms even when dragged well past the threshold.
- evidence: read
- severity: medium
- size: function
- cause: coincident bounds conflate a fixed extent with a shortage of room
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 3 -->
