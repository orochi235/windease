## A hidden workspace can cache a zero footprint and collapse when shown in zoom
- where: src/react/Workspace.tsx:322 (remeasure)
- scenario: Put an auto-height workspace in a CSS tab that uses display:none. While the tab is hidden, the workspace's observer measures zero width and height but saves every otherwise visible root in placed. Show the tab and set zoom to one of those roots in the same React update. The root is treated as already measured, immediately leaves flow, and the size-contained workspace uses the cached zero height. The zoomed branch never refreshes that footprint from the panes in flow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-box measurements count as valid in-flow footprints
- confidence: sure

## Reveal drags keep using the old scale after the container view changes
- where: src/react/RevealHandle.tsx:110 (step)
- scenario: Start dragging a hidden pane's reveal handle in a fitted container, then make the containing split wider with the keyboard or resize the window while holding the pointer. At the new fit scale the remaining pointer motion still contributes travel using the matrix captured on pointerdown. The reveal can arm early or fail to arm even after the pointer covers the new threshold distance. A visible resize handle uses the current frame for each sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: press-time coordinate matrix reused for subsequent pointer samples
- confidence: sure

## The Space key timer can clear the binding for a new activation
- where: src/react/affordances.tsx:686 (ClickAffordance)
- scenario: Release Space on a focused desktop or page control and press it again before the zero-delay cleanup runs. Input and timer tasks can run in that order. The second keydown records its binding, the first keyup's timer clears it, and a strategy reconfiguration before the second keyup can allow the native click to act on the replacement because a null binding is treated as assistive activation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deferred cleanup is unconditionally applied to the shared key ref
- confidence: likely

## An element binding can stay on a replaced zero-size element
- where: src/react/container-layout/binding.ts:58 (useElementBinding)
- scenario: A child component owns the branch that assigns an object ref passed to useContainerLayout. One branch renders a display:none placeholder and the child later replaces it with a visible viewport without rerendering the hook's owner. After the observer has delivered the placeholder's initial zero size, detaching it leaves its observed size at zero and need not deliver another notification. The old binding remains and the visible viewport is never observed.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ref replacement detection depends on a resize of the old element
- confidence: sure

## Turning fit on drops float and clear from the container's parent layout
- where: src/react/container-layout/styles.ts:109 (splitFrameStyles)
- scenario: A host uses an inline clear:both on a Container below a preceding float, or floats the Container beside surrounding text. Adding a designed viewport and fit puts those properties on the absolutely positioned inner box, where they have no effect. The outer frame participates in the parent layout without the authored float or clearance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parent-layout CSS properties are missing from the fitted frame's style split
- confidence: sure

## The custom-affordance prop docs require a workaround that the renderer API already handles
- where: src/react/container/props.ts:157 (StoreContainerProps)
- scenario: A Container author following the custom-affordance prop docs disables settle everywhere to get responsive dragging, or implements parallel state to change it during drags. The renderer already receives onActive and StoreContainer sends those reports to useSettle, so the documented alternatives omit the supported way to suspend settle only during a custom drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prop documentation predates the custom active-state callback
- confidence: sure

## Two views sharing a scroller overwrite each other's keyboard layout binding
- where: src/react/container-layout/layout.ts:224 (useDropContainerLayout)
- scenario: Render two views of the same parent inside one scrolling wrapper, passing that wrapper as scrollRef to each. The views can have different fixed viewports or measure different chrome. Shift+Arrow from a pane in the first view finds the second view's host at the shared wrapper and uses its layout when planning the move. Unmounting the second view deletes the entry without restoring the still-mounted first view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/binding.ts
- size: function
- cause: event-path lookup indexes the shared measurement element instead of the individual pane surface
- confidence: sure

## A fitted container reserves space even when its style hides it
- where: src/react/container/store.tsx:283 (StoreContainer)
- scenario: In a CSS grid or flex dashboard, toggle a fitted container with style={{ display: 'none' }}. This hides the absolute inner box, but the fitted frame still occupies its slot and retains the fit height. The same style removes an unfitted container's box from layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: authored hiding applies only to the inner box
- confidence: sure

## An authored transform replaces the view's pan and scale
- where: src/react/container/store.tsx:264 (StoreContainer)
- scenario: Give a container a view with scale 0.5 and a style.transform that rotates the container. The authored transform replaces the entire view transform in the merged style. The layout still reports scale 0.5 for visible geometry and scroll calculations, while the DOM draws a full-size rotated box. With fit, an authored transform can likewise cause the full-size box to be cropped by a frame sized for the fitted one.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts
- size: function
- cause: authored and generated transforms are spread onto the same CSS property
- confidence: sure

## Removing a container can leave its overflow compensation applied to the scroller
- where: src/react/container-layout/overflow.ts:234 (useOverflowOrigin)
- scenario: A scrolling dashboard has a desktop container and a wide sibling that keeps the wrapper horizontally scrollable. A window left of the desktop origin creates 120px of leading margin, so the hook scrolls the wrapper by 120px. Remove the desktop while leaving the wrapper and sibling mounted. The desktop's margin goes away, but its cleanup leaves the wrapper at the shifted offset, moving the remaining content even though there is enough scroll range to hold the old origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll teardown removes observers without undoing the generated margin's scroll adjustment
- confidence: sure

## Overflow compensation overwrites a leading margin declared in a stylesheet
- where: src/react/container-layout/overflow.ts:40 (scrollExtentStyle)
- scenario: A scrolling desktop gets a margin-left from its className. A window moved past the left edge causes the library to set an inline marginLeft and scroll by the full generated value. The authored margin is replaced and the scroll correction exceeds the actual box movement by the authored amount. The same margin passed through the style prop instead takes precedence and is left uncompensated.
- evidence: read
- severity: low
- fix:
- size: function
- cause: authored-margin detection examines only the style prop
- confidence: sure

## Workspace clip lengths cannot resolve percentage math containing atan2
- where: src/react/css-length.ts:37 (evaluate)
- scenario: Use a CSS inset clip with a length such as calc(40px * sin(atan2(50%, 100px))) on a workspace pane. Its value depends on the clip reference box, so when the browser retains the math in the computed clip-path, the parser returns NaN for the angular functions. The measurement drops the clip instead of constraining the seam to the browser's inset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the computed CSS math evaluator omits angular functions
- confidence: likely

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 12 findings, files read: 14 -->
