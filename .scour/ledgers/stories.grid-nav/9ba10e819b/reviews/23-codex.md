## The move comparison omits the structural difference when every source pane is selected
- where: src/react/stories/MoveNodes.stories.tsx:301 (OneBatchVersusALoop)
- scenario: In the unlocked story, also check Delta and run both boards. The batch removes all four children before checking whether Src should dissolve, leaving an empty Src. The loop hits one remaining child after its third move, so Src dissolves and Delta is promoted to the root before its own move to Dock. The Src readouts therefore show an empty container and a missing container, respectively. The story explains the different insertion orders but gives no account of this additional outcome reachable through its selection controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the explanation omits auto-unsplit between loop iterations
- confidence: sure

## Releasing a card over a page button can move it into the flowed grid
- where: src/react/stories/PagedGrid.stories.tsx:138 (DropBoard)
- scenario: In Flowed Drop, release an inbox card over a page number at the bottom of the board. The switcher is inside the registered board target. Flowed page cell resolution returns null, which falls through to ordinary insertion, so releasing on a page control can take the card out of the inbox and insert it into the current board order. The page buttons should be outside the card drop area, as they are in both Pages stories.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the drop resolver has no page-button exclusion
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx

<!-- done: 2 findings, files read: 10 -->
