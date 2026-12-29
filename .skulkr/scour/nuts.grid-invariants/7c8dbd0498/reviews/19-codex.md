## Stack focus validation evaluates collapse against config from before tab fallback
- where: src/nuts/preset-initial.ts:157 (initialPresetStack), src/nuts/preset-initial.ts:178 (createCollapseCheck)
- scenario: Load a stack with hidden tab H followed by visible editor A and empty tool group Z, with `activeId: 'H', fallback: 'next', zoom: 'Z'` and initial focus on A. A collapse policy that collapses Z while the parent's active tab is H correctly lets H's hide select A. The live policy then sees activeId A and leaves Z open, so zoom withholds A. Preflight still gives the policy the original activeId H, predicts that A is shown, and accepts focus on the withheld tab.
- evidence: read
- severity: medium
- size: function
- cause: collapse projection uses the original preset config after fallback
- confidence: sure

## Strip focus preflight misses panes withheld by the preset viewport
- where: src/nuts/preset-initial.ts:216 (initialPresetStrip), src/nuts/preset-initial.ts:252 (assertPresetInitialFocus)
- scenario: Give a root strip a 300px-wide preset viewport and `overflowMode: 'unplaced'`. Give its two panes 200px fixed widths and name the second pane as initial focus. The strip lays out only the first pane, but the preflight counts both as shown and the loader focuses the unplaced second pane.
- evidence: read
- severity: medium
- size: function
- cause: capacity projection omits the viewport and pane sizes
- confidence: sure

## Initial focus validation skips grid capacity and registered strategy aliases
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Set a grid preset's config to `{ cols: 1, maxItems: 1 }` and name the second of two visible panes as initial focus. Grid withholds the second pane, but the preset accepts it and the store focuses it. The same bypass occurs when a caller registers `stackStrategy` under a custom id and asks to focus an inactive tab. The checks look only for the literal ids `stack` and `strip`.
- evidence: read
- severity: medium
- size: design
- cause: focus preflight hardcodes strategy ids instead of asking the resolved layout
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 3 findings, files read: 3 -->
