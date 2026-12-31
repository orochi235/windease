## An unresolved logical margin can suppress the generated overflow margin
- where: src/react/container-layout/logical.ts:63 (physicalEdges)
- scenario: A container-hosting Panel in horizontal RTL declares `marginInline: 'var(--gaps)'` and its layout has left overflow. A theme change removes `--gaps`. The browser resolves the margin to zero, but Panel passes the unresolved style to the overflow hook, which still marks the left edge as authored and suppresses the generated margin needed to reach the negative content.
- evidence: read
- severity: medium
- fix: src/react/container-layout/overflow.ts, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: unresolved substitution treated as an authored physical edge
- confidence: sure

## A fitted container resurrects a class transform overridden by its inline transform
- where: src/react/container-layout/scoped-styles.ts:126 (useScopedStyles)
- scenario: Give a Container a class with transform: rotate(10deg) and style={{ transform: 'none' }}. With an explicit nonidentity view, the inline declaration suppresses the class rotation. Switch to fit="width" with a viewport that fits at half scale. The inline declaration moves to the frame, and the scoped-style reader now samples and composes rotate(10deg) on the box. A non-none inline transform similarly combines with the class transform instead of replacing it.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts
- size: function
- cause: moving the inline winner splits one CSS cascade across two elements
- confidence: sure

## A stylesheet transform marked important suppresses pan and zoom
- where: src/react/container-layout/styles.ts:68 (viewedStyle)
- scenario: Render a Container with view={{ x: 20, y: 0, scale: 0.5 }} and an authored class rule transform: rotate(10deg) !important. The scoped reader captures the rotation, but the composed transform is written as an ordinary inline style. The class still wins, so the box rotates without panning or scaling even as the layout exposes the requested view.
- evidence: read
- severity: medium
- size: design
- cause: generated and authored transforms compete for the same CSS property
- confidence: sure

## Inline overflow fallback animates the margin after the scroll has already been adjusted
- where: src/react/container-layout/overflow.ts:234 (useOverflowExtent)
- scenario: Use Container with a desktop strategy and scrollRef without loading the optional baseline CSS, with style={{ transition: 'all 200ms' }}. Drag a pane past the left edge. The fallback passes the generated margin to React as an inline declaration, which transitions from the old value. The origin hook adjusts scroll by the full target delta in the commit, while the margin and scroll range are still at their old positions. The origin jumps or drifts as the margin animates.
- evidence: read
- severity: medium
- size: function
- cause: transitions are only held for DOM probes and variable writes
- confidence: sure

## A vertical origin correction can shift the horizontal scroll in RTL
- where: src/react/container-layout/overflow.ts:546 (compensatedScroll)
- scenario: An RTL scroller starts at scrollLeft 0 with 100px of horizontal range. In a single desktop layout update, a pane extends the horizontal range to 200px and another pane crosses the top edge. Only the generated top margin changes. Because compensation runs for both axes, the horizontal calculation writes scrollLeft -100 even though its margin delta is zero. The same width increase without the top margin change leaves the user at the right edge.
- evidence: read
- severity: medium
- size: line
- cause: range changes trigger compensation on a reversed axis with no margin delta
- confidence: sure

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 5 findings, files read: 6 -->
