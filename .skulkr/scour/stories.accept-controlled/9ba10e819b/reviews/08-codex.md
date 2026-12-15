## The tuning readout hides fractional keyboard steps
- where: src/react/stories/AffordanceTuning.stories.tsx:71 (widthOf)
- scenario: Enter 1.5 in affordanceKeyStep and press Right twice on the first seam. Its initial width is 616 ÷ 3, and the handle adds 1.5 px on each press. The committed-width readout reports 207 and then 208, suggesting a 1 px second step. The story's numerical readout should expose the actual step. The input accepts the decimal and normalizes it back to 1.5 on blur.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: committed widths rounded to integer pixels
- confidence: sure

## The receding strategy gives the faintest card the highest stacking order
- where: src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)
- scenario: Open the five-card row with fade from front. The last card has depth 1 and opacity 0.2, yet it receives z: 100 while the fully opaque front card receives z: 0. The preset renders the larger z above the smaller one, so the strategy's stacking output is the reverse of the depth it demonstrates. Flipping the fade reverses the card ranks but preserves the contradiction.
- evidence: read
- severity: low
- fix: src/react/stories/Channels.stories.tsx
- size: line
- cause: stacking index increases with distance from the front
- confidence: sure

## Vertical overflow introduces horizontal scrolling in the content-sized dock
- where: src/react/stories/ContentSizing.stories.tsx:86 (ContentSizedDock)
- scenario: On a desktop with space-consuming scrollbars, add rows until Palette 1 pushes the 420 px dock into vertical overflow. The scrollbar narrows the scrollport, but the fixed viewport keeps the inner Container 260 px wide, matching the outer frame's width before the scrollbar. This introduces a horizontal scrollbar and clips the right edge until the user pans sideways. Growing the content height should only require vertical scrolling.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: line
- cause: fixed layout width ignores the scrollport's usable width
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 3 findings, files read: 8 -->
