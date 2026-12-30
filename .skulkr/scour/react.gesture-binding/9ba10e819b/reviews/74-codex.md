## Logical margin shorthands lose their second value when it comes from a CSS variable
- where: src/react/container-layout/logical.ts:57 (physicalEdges)
- scenario: A fitted container has style={{ marginInline: 'var(--pane-margin)' }} and inherits --pane-margin: 8px 16px from its parent. The adapter writes var(--pane-margin) to both physical margin longhands. Both declarations become invalid because a longhand accepts only one margin value. The shorthand should resolve to an 8px start margin and a 16px end margin.
- evidence: read
- severity: medium
- size: design
- cause: splitting a shorthand before CSS variable substitution
- confidence: sure

## Fitting a container breaks frame styles that reference local custom properties
- where: src/react/container-layout/styles.ts:214 (splitFrameStyles)
- scenario: Render a fitted Container with style={{ '--gutter': '12px', marginLeft: 'var(--gutter)' }}, using the usual CSSProperties intersection to type the custom property. The margin is moved to the outer frame while --gutter stays on its child. The frame cannot resolve the variable, so the authored margin disappears.
- evidence: read
- severity: medium
- size: function
- cause: moving CSS declarations outside their custom property scope
- confidence: sure

## Hiding a fitted container through its class leaves a blank frame in the layout
- where: src/react/container/store.tsx:306 (StoreContainer)
- scenario: A tab host hides a fitted Container by toggling a class whose rule sets display: none. The class is on the inner box, while the outer frame still occupies its configured width and height. The same Container without fit leaves no slot when hidden.
- evidence: read
- severity: medium
- fix: src/react/container-layout/overflow.ts
- size: design
- cause: frame visibility only accounts for lifecycle and inline display
- confidence: sure

## A scroll ref populated after the container commits can stay unbound
- where: src/react/container-layout/binding.ts:107 (useAttachedElement)
- scenario: A Container receives a scrollRef from its host while the scroll surface is still loading. The host attaches the element in a later commit without rendering the Container again. The initial lookup returned null, so no observer was attached and the Container continues using its own box as the viewport. Scroll offset and edge scrolling also remain disconnected until another Container render.
- evidence: read
- severity: medium
- size: design
- cause: empty object refs have no attachment notification
- confidence: sure

## A variable-defined transform origin suppresses the view transform
- where: src/react/container-layout/styles.ts:42 (viewedStyle)
- scenario: With a nonidentity view, set transform: 'rotate(10deg)' and transformOrigin: 'var(--pivot)' where an ancestor sets --pivot: 25% 70%. The view composition inserts the entire variable into an x-axis calc() and uses center for y. Substitution makes the combined transform invalid, so both the authored rotation and view disappear.
- evidence: read
- severity: medium
- size: function
- cause: splitting transform-origin before CSS variable substitution
- confidence: sure

## A split preview makes undrawn overlay panes eligible drop targets
- where: src/react/container/store.tsx:206 (readRenderedBaseLayout)
- scenario: Adapt the overlay-only split example in src/react/container.dropIntent.test.tsx to draw and mark pane B while omitting pane A. Hover B to start a layout split preview, then move onto A's base slot. The existence of B's marker makes the base-layout reader include A too. While the preview is active the drop resolver tests all those base placements, so the empty slot can take a split onto A.
- evidence: read
- severity: medium
- size: function
- cause: a single marker admits every overlay pane to the base layout
- confidence: sure

## An unregistered workspace root can keep its old slot in the row
- where: src/react/Workspace.tsx:693 (WorkspaceRoot)
- scenario: Keep the host's WorkspaceRoot wrappers mounted in a flex row and unregister the sidebar's store node. The registration history correctly keeps the missing endpoint in the arrangement so its neighbor can fill, but the sidebar wrapper is still reported placed. Its authored width still takes up space, preventing the neighbor from filling the vacated slot.
- evidence: read
- severity: medium
- size: function
- cause: the wrapper's visibility ignores known unregistration
- confidence: sure

## An explicit zero stylesheet margin is overridden by generated overflow spacing
- where: src/react/container-layout/overflow.ts:129 (stylesheetMargins)
- scenario: A desktop has a pane extending left of its viewport, and the host explicitly sets margin-left: 0 in a class to control the box's alignment. The margin probe treats the computed 0px as absence and applies a positive inline margin, shifting the box. Supplying the same zero through the style prop suppresses generated spacing.
- evidence: read
- severity: low
- size: design
- cause: computed zero conflates an authored margin with the default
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

<!-- done: 8 findings, files read: 16 -->
