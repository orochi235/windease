## Fitted frames lose margin shorthands supplied through CSS variables
- where: src/react/container-layout/logical.ts:59 (physicalEdges)
- scenario: Render a fitted Container with style={{ margin: 'var(--panel-spacing)', marginInlineStart: 0 }} and define --panel-spacing as 8px 16px in the enclosing theme. CSS can expand that variable into a two-value margin shorthand. The adapter instead assigns the whole var() to each physical margin longhand, where the two-value substitution is invalid, so the fitted frame loses the top, bottom and remaining side margins.
- evidence: read
- severity: medium
- fix: src/react/container-layout/overflow.ts, src/react/container-layout/styles.ts
- size: design
- cause: expanding CSS shorthands before variable substitution
- confidence: sure

## Valid uppercase transform-origin keywords disable the composed view transform
- where: src/react/container-layout/styles.ts:24 (originOffsets)
- scenario: Apply view={{ x: 0, y: 0, scale: 2 }} with style={{ transform: 'rotate(10deg)', transformOrigin: 'LEFT TOP' }}. CSS accepts the case-insensitive origin keywords, but the adapter embeds LEFT and TOP as lengths in translate(calc(...)), invalidating the whole transform. The box loses both the authored rotation and the view scale while the layout still reports scale 2.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive parsing of CSS keywords
- confidence: sure

## A workspace seam mis-sizes a rotated root
- where: src/react/Workspace.tsx:649 (writeDraggedSize)
- scenario: Place a 200px by 100px root with a 30-degree CSS rotation beside another workspace root in a sufficiently large frame. Its drawn horizontal extent is about 223px. An x-seam gesture that asks for 40 more workspace pixels writes about 236px of CSS width, which adds only about 31px to the drawn extent. The reported width and the measured width disagree, so the seam falls behind successive pointer samples.
- evidence: read
- severity: medium
- fix: src/react/workspace-measure.ts
- size: design
- cause: treating a rotated bounding-box extent as a single scaled CSS dimension
- confidence: sure

## A theme variable that resolves to none drops container pan and zoom
- where: src/react/container-layout/styles.ts:47 (viewedStyle)
- scenario: Pass style={{ transform: 'var(--panel-transform, none)' }} to a Container with a nonidentity view. With no theme override the authored transform validly resolves to none. Appending the generated translate and scale makes the substituted transform list start with none, which invalidates the entire declaration. The container renders without the view its layout reports.
- evidence: read
- severity: medium
- size: design
- cause: concatenating an unresolved authored transform into a transform list
- confidence: sure

## A clipped seam segment can take the only tab stop from a visible segment
- where: src/react/affordances.tsx:574 (AffordanceLayer)
- scenario: Use a Warp grid with a track seam split into row segments and scroll until frozen panes cover the first segment while a later segment of the same keyboard group remains visible. The first segment claims the group's tab stop even when clipping reduced it to zero area, so Tab focuses an invisible element and skips the visible handle.
- evidence: read
- severity: medium
- size: function
- cause: keyboard group selection ignores clipped geometry
- confidence: likely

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
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 5 findings, files read: 16 -->
