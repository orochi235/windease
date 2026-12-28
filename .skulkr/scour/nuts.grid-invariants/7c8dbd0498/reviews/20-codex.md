## A preset can focus a child that its grid leaves unplaced
- where: src/nuts/preset-initial.ts:244 (assertPresetInitialFocus)
- scenario: Load a grid with one column, one allowed row, and two ordinary leaf children, with initialFocus naming the second. The validator checks neither grid capacity nor grid placement, so the loader focuses the second leaf even though the grid leaves it unplaced. It should reject the target before registering the preset, as it does for a strip that withholds the target.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: visibility validation only covers stack and strip
- confidence: sure

## Strip overflow can leave the initial focus on an unplaced pane
- where: src/nuts/preset-initial.ts:216 (initialPresetStrip)
- scenario: A preset has a 100px-wide horizontal strip with overflowMode: 'unplaced' and two panes with minSize.w of 80px. With initialFocus on the second pane, the count-only projection accepts it. The strip uses an extent budget and withholds the second pane, so focus should be rejected before loading the preset.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: strip projection omits the viewport and item extents
- confidence: sure

## Stack fallback leaves the collapse policy reading stale projected config
- where: src/nuts/preset-initial.ts:179 (createCollapseCheck)
- scenario: A stack orders a hidden tab, an editor, and an empty tools group. Its config selects the hidden tab, zooms tools, and sets fallback: 'next'. A collapse policy keeps the empty tools group collapsed while the editor is inactive and opens it when the editor becomes active, reading parent.config. Hiding the first tab selects the editor, so the actual layout opens and zooms tools. The final projection still gives the policy the declared activeId and accepts initialFocus on the now-withheld editor.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: fallback config never reaches the projected collapse query
- confidence: sure

## Declarative focus preflight gives collapse policies state that the arrange lock prevents
- where: src/nuts/preset-initial.ts:186 (createCollapseCheck)
- scenario: Render a stack preset zoomed on an empty tools group whose preset declares state { docked: true } and lock.arrange: true. A collapse policy uses getNode(id) to collapse tools only when docked. The preflight applies the state and accepts initialFocus on the editor, but the declarative Zone skips that state under the arrange lock. Tools stays open and fills the stack, withholding the editor that receives focus.
- evidence: read
- severity: low
- fix: src/nuts/preset-initial.ts
- size: line
- cause: projected state ignores declarative arrange lock
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 4 findings, files read: 3 -->
