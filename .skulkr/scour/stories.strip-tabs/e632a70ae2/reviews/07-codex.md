## The Firefox preset map leaves pinned tabs behind when the live tab bar scrolls
- where: src/react/stories/StrategyMap.tsx:69 (mapTree)
- scenario: Open the Firefox strip preset's Properties and scroll its live tab bar horizontally. The pinned tabs stay by the leading edge in the live bar, while the map keeps drawing the original unscrolled positions for pinned and ordinary tabs. It still shows the initial arrangement even after a different set of ordinary tabs is visible.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx, src/react/stories/ExoticStrip.stories.tsx
- size: design
- cause: map recomputes raw placements without the host's scroll offset or sticky insets
- confidence: sure

## The map clips the outer half of outlines at its edges
- where: src/react/stories/StrategyMap.tsx:98 (StrategyMap)
- scenario: Open Properties for a preset whose root defines the map bounds and whose labels fit inside. The SVG viewBox ends at the root rectangle's edges, so the viewport clips the outer half of the root's centered stroke. A pane or container that defines an overflow edge gets the same treatment. The bounds should include the painted outlines.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle stroke extents are omitted from the viewBox
- confidence: sure

## Zoom's tab buttons have no associated tab panel
- where: src/react/stories/Strip.stories.tsx:465 (ZoomStackTabs)
- scenario: Switch Zoom to stack and select editor with a keyboard or screen reader. The button exposes its selected state, but has no aria-controls target, and the shared chrome renders the editor body as a generic div with no tabpanel role or label from the tab. The selected tab should identify its panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete tab and panel accessibility wiring
- confidence: sure

## Zoom's tabs intercept modified navigation keys
- where: src/react/stories/Strip.stories.tsx:445 (ZoomStackTabs)
- scenario: In stack mode, focus a tab and press Alt+Left in a browser that uses it for Back. The handler selects the previous tab and calls preventDefault, taking over the browser shortcut. The unmodified arrow should switch tabs, as in the Tab Stack story, while the modified shortcut should remain available to the browser.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing modifier guard
- confidence: sure

## The custom successor policy chooses Home after the user hides it
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: Hide Home on the custom board, then close Bravo. Home still has its focus capability, so the policy returns its ID. The store rejects the hidden successor and logs that the policy returned an unusable value before focusing Charlie. The example policy should defer directly when Home is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: capability check used as a visibility check
- confidence: sure

## The stack-on-drop instructions omit the target needed to tear a tab out
- where: src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)
- scenario: Drop Editor onto Preview to make a two-tab stack, then follow the instruction to drag the active pane by its header below the tabs. Releasing farther down inside the same stack keeps it in the stack. Dropping outside the stack near Console's outer edge dissolves it. The instruction should specify where to drop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag source described without the required drop destination
- confidence: sure

## Inactive tabs reference panel IDs that are absent from the DOM
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:436 (BandTabs)
- scenario: Open either tab stack story with multiple tabs and inspect an unselected tab. Its aria-controls names a panel that Container has withheld and never mounted. Switching tabs fixes the reference for the newly selected tab and breaks it for the previously selected tab. Each exposed control relationship should resolve to a panel element.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unconditional control IDs coupled to active-only panel markup
- confidence: sure

## Adding top or bottom stacked tabs can hide the selected pane's content
- where: src/react/stories/TabStack.stories.tsx:478 (TabsAndSide)
- scenario: Keep the default stacked tabs on top and click Add a pane seven times. Ten 24px bars consume 240px of the stack's roughly 244px height. Selecting a tab then shows only a sliver of its pane, with its title and body text clipped. The add limit should reserve usable space for the pane as well as room for the bars.
- evidence: read
- severity: low
- fix: e2e/tab-stack.spec.ts
- size: line
- cause: capacity calculation reserves space only for tab bars
- confidence: sure

## Files read
src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 8 findings, files read: 4 -->
