## Fitting a container drops variable-backed logical insets and scroll margins
- where: src/react/container-layout/scoped-styles.ts:46 (useScopedStyles)
- scenario: Give a fitted Container style={{ '--offset': '8px 16px', position: 'relative', insetInline: 'var(--offset)', scrollMarginInline: 'var(--offset)' }} through a CSSProperties-typed style object with the custom property, or define --offset in the box's class. The logical shorthands become physical longhands containing the same two-token substitution, which is invalid for each longhand. The start and end edges should get 8px and 16px respectively.
- evidence: read
- severity: medium
- fix: src/react/container-layout/logical.ts
- size: function
- cause: substitution checks authored keys before logical properties are mapped to frame keys
- confidence: sure

## Panning or zooming a container discards the transform from its CSS class
- where: src/react/container-layout/styles.ts:53 (viewedStyle)
- scenario: Give a Container className="tilted" with .tilted { transform: rotate(10deg) } and change its view from identity to scale 2. The view's inline transform replaces the class rotation. The box should stay tilted while the view scales it, as it does when the same rotation is supplied through style.transform.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: function
- cause: composition reads only the inline transform
- confidence: sure

## A fitted container resolves font-relative logical insets in the frame's font
- where: src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)
- scenario: Fit a Container inside a 16px-font parent and declare style={{ position: 'relative', fontSize: 24, insetInlineStart: '1em' }}. The logical inset is moved to the frame as 1em and shifts the frame 16px. A physical left with the same value is resolved in the box and shifts the frame the intended 24px.
- evidence: read
- severity: low
- fix: src/react/container-layout/logical.ts
- size: function
- cause: logical inset keys are absent from the frame-scope check
- confidence: sure

## A fitted frame's variable-backed margin does not follow hover
- where: src/react/container-layout/scoped-styles.ts:86 (useScopedStyles)
- scenario: Set style={{ marginLeft: 'var(--indent)' }} on a fitted Container and use its class to define --indent: 8px normally and --indent: 24px on :hover, without a transition. Hovering the box changes the browser's resolved custom property without a DOM mutation or box resize. The frame retains the old margin until another observed event, even though an unfitted container updates immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the resolved carrier is cached without observing interaction state changes
- confidence: sure

## A pane's click handler can hide it and then the wrapper raises it
- where: src/react/affordance-hit.ts:137 (clickRaiseHandler)
- scenario: In a CSS-flow Container with raise: 'click', click a pane's own button that calls store.hideNode(id). When the same event bubbles to the pane wrapper, its node still belongs to the parent, so the wrapper raises the already-hidden pane and changes its rank. Showing it again unexpectedly puts it above its siblings even though its last action was to hide.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the wrapper checks live membership without checking live visibility
- confidence: sure

## A fitted frame's ch margins use the surrounding font
- where: src/react/container-layout/scoped-styles.ts:50 (useScopedStyles)
- scenario: Give a fitted Container style={{ fontFamily: 'monospace', fontSize: 24, marginLeft: '4ch' }} in a 16px proportional-font parent. The margin moves to the frame as 4ch, where its width is based on the parent's zero glyph. The margin should be four zero glyphs of the 24px monospace font declared on the container.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only em dimensions are resolved before moving styles across font scopes
- confidence: sure

## Zoom accepts a workspace with no box to size the root into
- where: src/react/Workspace.tsx:224 (isLaidOut)
- scenario: Render a Workspace with style={{ display: 'contents' }} inside a grid so its roots participate directly in that grid, then set zoom to a root ID. The footprint check accepts the boxless wrapper as laid out. Zoom takes the root out of grid flow and uses the wrapper's zero clientHeight. The workspace's documented pending-zoom behavior should keep the root in flow until the wrapper has a box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the footprint check only recognizes display none as preventing layout
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-controls.ts
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 7 findings, files read: 17 -->
