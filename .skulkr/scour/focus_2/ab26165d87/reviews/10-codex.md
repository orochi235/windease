## An unmeasured second host can disable stack arrival selection in the view that is drawing
- where: src/focus/strategy-visibility.ts:171 (focusHost)
- scenario: Mount a measured host for a stack configured with `show: 'dropped'`, then attach another host for the same container whose registry lacks the stack's strategy ID. While that second host is still unmeasured, move a visible tab into the stack. `selectArrival` uses the newer host's registry and sees no stack, so the measured view keeps showing its old tab. Visibility projection in `hostAnswers` still recognizes the original measured host as the drawing view.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/focus/arrangement.ts
- size: function
- cause: newest attachment is treated as the renderer even when only the older host draws
- confidence: sure

## Cached wrapper admission can recheck the wrong version of a prospective child
- where: src/focus/strategy-visibility.ts:231 (layoutAdmissions)
- scenario: Drag a pane with a grid cell assignment into a page-wrapped stack whose child filter excludes panes that still have a cell assignment. The move clears the cell before the arrival is evaluated, so the projected pane passes the filter. The trial rechecks admission against the live pane, which retains its cell after rollback. The check fails even with identical inputs, so the hover cannot reuse the trial.
- evidence: read
- severity: low
- fix:
- size: line
- cause: projected child replaced with the pre-drop truth record
- confidence: likely

## Headless content measurements carry over to a different pane that reuses an ID
- where: src/focus/strategy-visibility.ts:575 (focusLayoutInputs)
- scenario: A headless shelf draws a content-sized pane using a measured size. Unregister it and register and show a new content-sized pane with the same ID under the same shelf. Before the next draw supplies the new pane's size, focus projection hands the replacement the old pane's measurement and can select it as a placed successor. A headless draw with no measurement or preferred size for the replacement leaves it unplaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child measurements are keyed only by ID for the lifetime of the parent strategy installation
- confidence: sure

## Reveal detection trusts a zero-width flow measurement after a branch becomes placed
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A geometry source supplies rectangles and no currency callback. A child group in a CSS flow container has a recorded zero-width box. Switch its parent to placed rendering with a measured grid that gives the group a full cell, and reorder the focused pane inside the group before the host updates its rectangles. The former flow layout answers `unknown`, and the old box is present, so `undrawnGeometry` marks it current. The announcer then treats the ancestor as too small and suppresses the reorder announcement even though the new layout opens it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the unknown-to-open check recognizes explicit exclusion but ignores a measured box too small to enter
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
