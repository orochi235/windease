## The two move boards can compare different input orders on a second run
- where: src/react/stories/MoveNodes.stories.tsx:146 (Board)
- scenario: With the default selection, run both boards once, then run both again. The first run leaves the selected nodes in opposite Dock orders. The second run gathers the nodes from the current board order, so the loop reverses its already-reversed run and both Docks end up in Alpha–Bravo–Charlie order. The controls still present the buttons as a comparison over the same input. A repeatable comparison needs a common starting tree or a way to reset both boards while keeping Charlie unlocked.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: independent mutable boards supply the order for repeated comparisons
- confidence: sure

## The navigation story omits the geometry requirement for policy results
- where: src/react/stories/NavigationPolicy.stories.tsx:145 (WrappingAtTheEnds)
- scenario: A consumer copies the explanation and returns a visible, focusable pane withheld by its parent layout, such as an inactive stack tab. The policy result still falls through to built-in navigation because resolveNavigation checks reachability and ancestor placement as well as focusability. The story should describe those constraints.
- evidence: read
- severity: low
- fix: src/react/stories/NavigationPolicy.stories.tsx
- size: line
- cause: incomplete description of override validation
- confidence: sure

## Selecting a minimum row height of zero applies a positive floor
- where: src/react/stories/Justified.stories.tsx:129 (Photos)
- scenario: At the default target of 160, move Min row height from 10 to 0. The slider reports 0, but the story deletes minRowHeight and the strategy applies its 80px default. Lowering the slider increases the floor, and the strategy's supported zero-floor mode is unreachable through the control. Default and numeric zero need distinct controls or values.
- evidence: read
- severity: low
- fix: src/react/stories/Justified.stories.tsx
- size: function
- cause: zero doubles as the default sentinel
- confidence: sure

## An occupied cell drop silently clears the element's assigned cell
- where: src/react/stories/Grid.stories.tsx:316 (CellDropToggle)
- scenario: Enable Drop onto a cell and drag Oxygen from its assigned cell onto Beryllium. The cell resolver finds the destination occupied, so the drop falls through to a reorder and clears Oxygen's cell. Oxygen appears in the first free cell of the flow, such as column 1 of row 0 on the initial table. The cell-drop control should preserve Oxygen's existing cell when the requested occupied destination cannot accept it, or explicitly disclose the fallback.
- evidence: read
- severity: medium
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: cell-drop mode inherits same-parent reorder fallback
- confidence: sure

## The keyboard move story cannot move a pane back into an emptied right group
- where: src/react/stories/KeyboardMove.stories.tsx:130 (MoveWithShiftArrow)
- scenario: Use Shift+Left to move Delta and Echo to the left group. The right group stays on screen, but Shift+Right from a left-group pane no longer sends it across as the instructions say. The directional move resolver needs a focusable destination pane and the empty group has none. The story needs a recovery control or a way to keep the right group a valid destination.
- evidence: read
- severity: low
- fix: src/react/stories/KeyboardMove.stories.tsx
- size: function
- cause: keyboard transfers are demonstrated with no recovery for an empty destination
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 5 findings, files read: 5 -->
