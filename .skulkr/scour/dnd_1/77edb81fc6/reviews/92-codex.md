## A tear can use a float strategy the destination has already replaced
- where: src/dnd/DragEngine/accept/planned.ts:39 (plannedDrop)
- scenario: A tab is released over its desktop ancestor. The host's contentPoint callback changes that ancestor to a strip during final tear geometry resolution. planDrop already captured the desktop strategy, and the repeated site check accepts the same node with its new strategy. floatNode uses the old desktop hook to write coordinates into the strip and moves the tab out of the stack. The tear should be refused once its destination no longer floats children.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: revalidation checks destination identity but not tear eligibility
- confidence: sure

## A drop target inside a modal can auto-scroll the background
- where: src/dnd/DragController.ts:650 (scrollingLayer)
- scenario: A native modal dialog sits inside a scrollable workspace in the DOM. Its drop target names that workspace as its scrollEl, as in the setup of the existing modal clipping test. Holding a drag over the dialog near an edge of that scroll box can scroll the background workspace. The modal's top-layer boundary already excludes that ancestor from clipping, and should exclude it from this drag's auto-scroll too.
- evidence: read
- severity: low
- size: function
- cause: scroll selection ignores the top-layer boundary
- confidence: sure

## A live target ref can switch the view used to size a torn tab
- where: src/dnd/DragController.ts:911 (preferSourceView)
- scenario: Two views of one stack have different body sizes. A tab begins a drag in the first view and the first sample caches the registrations resolving to its target element. The host then retargets one of those registrations' live element callbacks to the other view while leaving the source view and another registration for it mounted. The preferred target can still supply the second view's geometry or drawnPlacements because the registration itself never changed. The tear should keep using the initiating view while that view still has a registration.
- evidence: read
- severity: low
- size: function
- cause: source target cache ignores live element identity
- confidence: sure

## Admission reruns a sorted ancestor layout on every sample when a collapse policy is installed
- where: src/dnd/DragEngine/branch.ts:22 (dropBranchVisible)
- scenario: A workspace uses a collapse policy for its sidebars and has a measured shelf container sorting panes by height. A pane in that shelf is itself a registered drop target. Each admission sample checks the branch before consulting the cached drop trial. childrenShowing bypasses its memo whenever the store has a collapse policy, even one that answers null throughout this branch, and askHost reruns shelf layout and sorts the ancestor's children. A resting drag over the same target therefore keeps doing superlinear work even when its plan, layout inputs and collapse answers hold.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/dnd/DragEngine/accept/site.ts
- size: design
- cause: branch visibility recomputes layout ahead of trial reuse
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 4 findings, files read: 15 -->
