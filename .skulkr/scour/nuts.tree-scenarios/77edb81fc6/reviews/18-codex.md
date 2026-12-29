## Dockview restores a saved zero-width or zero-height pane as an unsized pane
- where: src/nuts/tree-scenarios/presets/dockview.ts:34 (childShares)
- scenario: Import a horizontal grid saved at 800 px with two leaves sized 0 and 800. The zero becomes missing, and with no spare extent it receives the positive sibling's mean size. Both groups reopen at 400 px. A saved zero is a stated size and should not receive the fallback for an omitted size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero treated as missing
- confidence: sure

## The shipped i3 workspace shows an active-window style without entering focus
- where: src/nuts/tree-scenarios/presets/i3.ts:232 (I3_PRESET)
- scenario: Load I3_PRESET with presetToStore. The preset applies the i3-focused class to nvim, but supplies no data.initialFocus, so the store starts with no focused window. The indicated window and the window targeted by focus-dependent actions should agree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus represented only in CSS metadata
- confidence: sure

## Golden Layout accepts tab-selection options on items that cannot select tabs
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:15 (GoldenItemFields)
- scenario: Pass a row containing two stacks and set activeItemIndex: 1 on that row. This typechecks, but walk only reads activeItemIndex in the stack case, so the supplied choice has no effect. The declared input should require the selection on a stack.
- evidence: read
- severity: low
- fix:
- size: design
- cause: stack-only field shared by every item variant
- confidence: sure

## i3 tabbed and stacked groups forget the previous selection when a window closes
- where: src/nuts/tree-scenarios/presets/i3.ts:108 (fromI3Layout)
- scenario: In the imported monitoring stack, show irssi, then weechat, then neomutt and close neomutt. The stack's default selection falls back to the first remaining window, irssi. i3 returns to the most recently focused remaining window, weechat. Both imported stack modes omit the available recent fallback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing recent stack fallback
- confidence: likely

## Golden Layout gives flex panes twice the oversubscription budget at exactly 100 percent
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:53 (goldenShares)
- scenario: Import a row with a 100% editor and a 1fr terminal. The equality branch assigns another 100 percentage points to the terminal, so each gets half. Golden Layout's flex allocation for a fully committed percentage budget gives flex panes 50 percentage points before normalizing, yielding a two-thirds editor and one-third terminal.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: separate equality branch assigns a full flex budget
- confidence: likely

## Files read

src/nuts/tree-scenarios/index.ts
src/nuts/tree-scenarios/layout-tree.ts
src/nuts/tree-scenarios/presets/dockview.ts
src/nuts/tree-scenarios/presets/emacs.ts
src/nuts/tree-scenarios/presets/golden-layout.ts
src/nuts/tree-scenarios/presets/i3.ts
src/nuts/tree-scenarios/presets/ids.ts
src/nuts/tree-scenarios/presets/index.ts
src/nuts/tree-scenarios/presets/trading-desk.ts
<!-- done: 5 findings, files read: 9 -->
