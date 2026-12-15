## A fast seam drag can cross the bury threshold without arming
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: Drag the Files/Editor seam 200 px right in one pointermove from its initial position and release. Editor has 160 px of travel to its floor and the remaining 40 px exceeds the 24 px close threshold, but no ✕ appears and Editor stays open.
- evidence: read
- severity: medium
- size: line
- cause: missing travelToEnd input makes trackBury discard the portion of a move that crosses a bound
- confidence: sure

## A returning Later card previews in Later and drops in Now
- where: src/react/stories/CustomStrategy.stories.tsx:49 (lanesStrategy.layout)
- scenario: Drag payroll from Later to the inbox, then drag it back and hold it over the board. The transferred card still carries lane: 'later', so the live preview opens space in Later even though the drop resolver selects a Now seam and land puts the card in Now. The preview should depict the Now landing.
- evidence: read
- severity: medium
- size: line
- cause: incoming preview reads the source placement without applying the landing lane
- confidence: sure

## Restoring an icon can leave the restored window behind other windows
- where: src/react/stories/Desktop.stories.tsx:137 (DesktopWindow)
- scenario: In Icon Minimize, minimize win-1, click win-2 to raise it, and click the win-1 restore icon. Win-1 opens behind win-2 in their overlapping region. Clicking the restore icon should bring the window forward, as clicking its shaded bar does.
- evidence: read
- severity: medium
- size: line
- cause: the icon branch bypasses the window click handler that selects the restored window
- confidence: sure

## Switching raise policies can leave an already selected window unable to raise on refocus
- where: src/react/stories/Desktop.stories.tsx:489 (RaiseDesktop)
- scenario: In focus mode, focus win-1. Switch to click mode and click win-2 to raise it. Switch back to focus mode and click an exposed part of win-1. Win-1 receives DOM focus but stays behind win-2, even though the story promises that focusing a window raises it.
- evidence: read
- severity: medium
- size: function
- cause: click mode suppresses focus input while retaining the previous store focus, which the focus handler treats as already selected on re-entry
- confidence: sure

## The custom seam ignores movement delivered with pointer release
- where: src/react/stories/CustomSeam.stories.tsx:133 (GripSeam)
- scenario: Release a touch or pen at a different x-coordinate from the last pointermove. Even in the middle of the seam's range, the seam stops at the last move sample instead of reaching the release coordinate. The built-in affordance applies that final sample before deciding whether to commit.
- evidence: read
- severity: low
- size: function
- cause: the release callback discards the PointerEvent coordinates
- confidence: sure

## Narrowing a rightmost stack clips its tabs out of pointer reach
- where: src/react/stories/DeclarativeDrop.stories.tsx:100 (Tabs)
- scenario: In Drop Intent, stack Alpha onto Charlie, then drag the seam after Bravo right until the rightmost stack is about 30 px wide. The tab buttons still require their intrinsic widths, so Alpha's tab extends beyond the shelf's clipped right edge. Switching tabs should stay possible by pointer while the stack still has a visible body.
- evidence: read
- severity: low
- fix: src/react/stories/declarative-drop.css
- size: function
- cause: the tab strip has no overflow handling and the stack has no tab-aware minimum width
- confidence: likely

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx
<!-- done: 6 findings, files read: 5 -->
