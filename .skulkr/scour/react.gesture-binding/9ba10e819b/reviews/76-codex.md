## Pressing Enter and Space together can click a control twice for the same Enter press
- where: src/react/affordances.tsx:744 (ClickAffordance)
- scenario: On a focused desktop toggle, press and hold Enter so it clicks, then press Space while Enter is held → Space replaces the sole key record with an unspent record, so the next Enter repeat generates a second click and consumes Space's record. Each key press should keep its own activation state.
- evidence: read
- severity: low
- size: function
- cause: one activation record shared by two keys
- confidence: sure

## A custom neighbor resize can switch to a different pane before React redraws the seam
- where: src/react/affordances.tsx:506 (AffordanceLayer)
- scenario: Start a custom drag of the A–B seam in a neighbor-resize strip ordered A, B, C. Reorder C between A and B through the store, then dispatch another sample while the old callback is still committed, for example while publication is throttled. A and B still have the same registration, lifecycle and parent, so the binding check passes. The host resolves the same seam ID to A–C and resizes C. The built-in path checks the live participants and rejects this sample.
- evidence: read
- severity: medium
- size: function
- cause: custom drag validates old pane records but does not match them to the live seam
- confidence: sure

## Page scrolling leaves a workspace seam behind when one root sticks to the viewport
- where: src/react/Workspace.tsx:447 (Workspace)
- scenario: Put a sticky sidebar beside a taller main root and scroll the page through the sidebar's sticky threshold. The sidebar moves relative to the workspace without changing size. The page's scroll event targets the document, which is absent from the element-only frames set, so the measured seam keeps its old cross-axis position or length until another refresh.
- evidence: read
- severity: medium
- size: line
- cause: document scroll is filtered out
- confidence: sure

## Fitting breaks multi-value CSS variable shorthands when another edge is logical
- where: src/react/container-layout/logical.ts:56 (physicalEdges)
- scenario: Define --outer as 12px 24px on an ancestor and give a fitted Container style with margin: 'var(--outer)' followed by marginInlineStart: 8. The helper expands var(--outer) into separate longhands, each invalid after substitution because a longhand accepts one value. In LTR the frame gets the 8px left edge but loses the 12px top and bottom and 24px right edges.
- evidence: read
- severity: medium
- size: function
- cause: shorthand expansion before CSS variable substitution
- confidence: sure

## A CSS variable supplying the transform origin can disable the entire container view
- where: src/react/container-layout/styles.ts:42 (viewedStyle)
- scenario: Apply a nonidentity view to a Container with transform: 'rotate(10deg)' and transformOrigin: 'var(--pivot)', where --pivot is 20% 30%. The generated translate puts the whole two-value variable in a one-length argument, invalidating the transform after substitution. The view and authored rotation both disappear while the host still reports the requested scale.
- evidence: read
- severity: medium
- size: function
- cause: unresolved transform-origin shorthand reused as a single length
- confidence: sure

## Overflow growth overrides an explicit zero stylesheet margin
- where: src/react/container-layout/overflow.ts:129 (stylesheetMargins)
- scenario: Set margin-left: 0 in the stylesheet for a desktop Container in a scroller. Move a window past the left edge. The stylesheet check treats its resolved 0px exactly like a missing declaration and emits a positive inline margin plus scroll compensation. The same declaration through the style prop takes precedence as documented.
- evidence: read
- severity: low
- size: function
- cause: computed zero used as a test for declaration presence
- confidence: sure

## Placed overlay panes lose the geometry used for arrow-key navigation
- where: src/react/container/store.tsx:192 (StoreContainer)
- scenario: Draw panes from a placed Container's overlay without chrome, using focusable data-node elements at the supplied placements. The base-layout path recognizes those markers for pointer drops, but geometry publishing is given an empty placement map and the flow measurement path is off. Keyboard navigation therefore cannot score these panes by their displayed positions.
- evidence: read
- severity: medium
- size: function
- cause: placed geometry is gated on the presence of chrome
- confidence: sure

## A workspace seam keeps stale bounds when a child is remeasured inside a fixed-size root
- where: src/react/Workspace.tsx:298 (Workspace)
- scenario: Register a strategy whose limits hook uses the natural width of a content-sized child as its root's minimum. Change that child's text or load its image while the WorkspaceRoot and its ancestors keep the same border boxes. The host updates its natural measurements, but the Workspace listens only to store publications and host attachment changes. Its drawn separator can keep advertising the old minimum while a new drag uses the new limit.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/focus/strategy-visibility.ts
- size: function
- cause: workspace cache invalidation omits host input changes
- confidence: sure

## An overlay pane that was never rendered can become a split target during a preview
- where: src/react/container/store.tsx:206 (StoreContainer)
- scenario: In a placed Container with overlay and no chrome, draw only A with a data-node marker and omit B, even though the strategy places both. Start an accepted layout preview over A, then move the pointer to B's empty slot. The displaced hit test uses base placements, and the presence of A's one marker makes the base reader return B too. The resulting intent can target the absent B, whose empty slot was not a target before the preview.
- evidence: read
- severity: medium
- size: function
- cause: one overlay marker is treated as proof that every placement is drawn
- confidence: sure

## Fitting separates moved style declarations from the custom properties they depend on
- where: src/react/container-layout/styles.ts:216 (splitFrameStyles)
- scenario: Set --gutter: 12px and marginLeft: 'var(--gutter)' together in a Container's style. The unfitted box uses the margin. With fit enabled, marginLeft moves to the frame while --gutter stays on its child, so CSS cannot resolve the frame's margin and the intended gap disappears.
- evidence: read
- severity: medium
- size: function
- cause: variables remain on a descendant of their consuming declarations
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
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 10 findings, files read: 16 -->
