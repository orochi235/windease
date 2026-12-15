## The Properties map lays out responsive trees at their preset dimensions
- where: src/react/stories/StrategyMap.tsx:89 (StrategyMap)
- scenario: Open Exotic Trees on a narrow browser and select Properties → the live tree measures its responsive frame, but the map lays out the i3 tree at the preset's 1920×1080, making its fixed 20px title bands and the remaining pane bodies occupy different proportions from the live example.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: preset viewport substituted for live layout viewport
- confidence: sure

## The Firefox overflow map clips its strategy label
- where: src/react/stories/StrategyMap.tsx:117 (StrategyMap)
- scenario: Select Properties for the Firefox 100-tab strip preset → roughly 7,500 layout pixels of tabs fit into a 560px-wide image, so the 40px-high map is about 3px high. The 9px minimum label size and unchanged SVG viewBox clip the strategy label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label bounds excluded from map extents
- confidence: sure

## Hiding Home makes the custom policy nominate an unavailable successor
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: Hide Home and close Bravo on the custom board → Home retains its focus capability, so the policy returns Home even though it is hidden. The store rejects that answer and falls back to Charlie, reporting an unusable policy answer in traces. The policy should defer when Home is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: capability check used as an eligibility check
- confidence: sure

## Stack on Drop tells users to drag a tab that has no drag handle
- where: src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)
- scenario: Stack Editor onto Preview, then drag the Editor tab button to the right edge of Console as the story suggests → the button starts no drag and the stack stays intact. The supported gesture starts on the active pane's drag handle below the tab row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story instructions name the tab instead of the pane handle
- confidence: sure

## Inactive tab buttons point to missing tabpanels
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:434 (BandTabs)
- scenario: Stack Editor onto Preview or open Tabs and Side → inactive buttons still advertise a `ts-panel-*` ID via `aria-controls`, but Container unmounts the inactive pane and removes that ID from the document. Assistive technology cannot resolve the advertised relationship.
- evidence: read
- severity: low
- fix:
- size: function
- cause: control references outlive conditionally mounted panels
- confidence: sure

## Stacked tabs use arrow keys perpendicular to their actual order
- where: src/react/stories/TabStack.stories.tsx:419 (BandTabs)
- scenario: Open Tabs and Side with its default stacked/top settings and focus Editor → Preview is immediately below it, but Down does nothing and Right selects Preview. Stacked left/right puts the bars in columns and has the inverse mismatch. The tablist also announces the wrong orientation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: orientation inferred from the edge without accounting for stacked geometry
- confidence: sure

## Adding the tenth title bar leaves at most four pixels for the body
- where: src/react/stories/TabStack.stories.tsx:477 (TabsAndSide)
- scenario: In the default stacked/top story, click Add a pane seven times → ten 24px bars consume 240px of a 244px layout before the nested frame border. The selected pane's clipped body is only about four pixels tall, so selecting another tab cannot show its contents as the story promises.
- evidence: read
- severity: low
- fix: e2e/tab-stack.spec.ts
- size: line
- cause: add limit reserves space for bars only
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 7 findings, files read: 4 -->
