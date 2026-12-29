## An empty frozen reveal slice can block the next reveal handle
- where: src/react/affordances.tsx:495 (AffordanceLayer)
- scenario: A custom strategy draws two x-axis reveals over a frozen column. The first scrolls under the column and is fully covered. The second has its own sticky x inset and stays above it. When their rectangles coincide during scroll, the first is correctly reduced to a keyboard-only button, but the second still uses the first's original rectangle as a cover and loses its pointer hit area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reveal occlusion uses the pre-clip rectangle
- confidence: likely

## An undefined authored margin erases the generated overflow margin
- where: src/react/container/store.tsx:267 (StoreContainer)
- scenario: A scrolling desktop uses `style={{ marginLeft: compact ? 8 : undefined }}` and a window moves left of the layout origin. With compact mode off, the extent helper treats the undefined margin as unset and generates a positive left margin. The final style spread replaces it with undefined, while the scroll-origin hook still compensates for the generated margin. The negative-coordinate window loses the scroll space intended to make it reachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undefined style entries overwrite generated styles
- confidence: sure

## A held reveal can commit across a strategy replacement
- where: src/react/RevealHandle.tsx:154 (RevealHandle)
- scenario: Start pulling a hidden pane's reveal, then replace the registered strategy with a different implementation that uses the same reveal ID, axis, and direction for that pane. The replacement host inherits the viewport and can draw the same keyed handle immediately. The built-in press still matches the pane's lifecycle, so release can commit against the replacement strategy using travel from the old one. The custom handle's binding already retires on a changed strategy definition.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: the press records the pane but omits its strategy binding
- confidence: likely

## A mounted container can lose its viewport when its optional scroller is detached
- where: src/react/container/store.tsx:121 (StoreContainer)
- scenario: Pass a ref object as `scrollRef` and omit the fixed viewport. Keep the container mounted while the surrounding application detaches the scroll surface, for example when switching to an unscrolled layout while retaining the same scroll ref prop. The ref object still wins over the container's own ref even when its current value is null. The host clears its viewport and stops placing panels although the container's own DOM box is still measurable.
- evidence: read
- severity: medium
- fix: src/react/container-layout/layout.ts, src/react/container-layout/binding.ts
- size: function
- cause: viewport fallback tests the ref object instead of the attached element
- confidence: sure

## The custom-affordance prop guide omits the resize lifecycle callback
- where: src/react/container/props.ts:158 (StoreContainerProps)
- scenario: A consumer implementing a custom seam follows the prop's directions for avoiding settle animation and sets `settleMs={0}`. This also removes animations between gestures. The actual renderer receives `onActive` and the container already uses its notifications to suppress settling during a gesture, so the prop guide leads consumers away from the supported gesture-scoped behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale prop documentation
- confidence: sure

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

<!-- done: 5 findings, files read: 14 -->
