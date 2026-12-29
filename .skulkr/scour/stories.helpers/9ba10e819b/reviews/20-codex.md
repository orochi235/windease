## Switch tab can select the tab that is already showing
- where: src/react/stories/Showing.stories.tsx:146 (nextTab)
- scenario: Focus and close Tab One, then drag Card A to the end of the stack. The stack displays Tab Two as its fallback while config still names Tab One. Clicking Switch tab chooses Tab Two again, even though Card A is available and should be shown on that click.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: compares against the configured ID instead of the displayed tab
- confidence: sure

## Switch tab cannot reach a third tab
- where: src/react/stories/Showing.stories.tsx:150 (nextTab)
- scenario: Click Switch tab to show Tab Two, then drop Card A on the lower half of Tab Two so it is inserted after it. Repeated clicks on Switch tab alternate between Tab One and Tab Two because the handler picks the first child different from the active one. Card A should also be reachable.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: selects the first nonactive child instead of advancing through the order
- confidence: sure

## A previous resize leaves a hole in the hide-on-overshoot demo
- where: src/react/stories/SeamBury.stories.tsx:147 (makeHideStore)
- scenario: Resize Sidebar a little and release normally, then drag it past its floor to hide it. The first gesture writes a fixed pixel width to Editor. The hide restores that width, leaving unused space after Outline instead of having Editor take Sidebar's space as the instructions say.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: Editor relies on the default flexible width, which a seam resize replaces
- confidence: sure

## Strict splits compare transformed pixels with layout-pixel floors
- where: src/react/stories/SplitOperation.stories.tsx:31 (strictFor)
- scenario: Render the story under a half-scale presentation transform, enable the 120px floor, and click split both on the initial pane. The roughly 718×438 layout box has room for two rows of 120px panes. The handler supplies its roughly 359×219 screen box instead, so the split is refused.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reads screen dimensions from getBoundingClientRect
- confidence: sure

## Split measurements can come from another mounted story instance
- where: src/react/stories/SplitOperation.stories.tsx:31 (strictFor), src/react/stories/SplitOperation.stories.tsx:37 (rowSizeOf)
- scenario: Mount two SplitAndUnsplit components side by side and click split x in both. Shrink the first instance's p2 to 80px, keep the second instance's p2 at its original width, then enable the 120px floor and click split y in the second instance. The document query returns the first p2's 80px width and refuses the split even though the second p2 has room. The parent-row query likewise uses the first matching ID when whole-row mode is enabled.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: document-wide selectors for store-local IDs
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/RestingPointer.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/Showing.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 5 findings, files read: 9 -->
