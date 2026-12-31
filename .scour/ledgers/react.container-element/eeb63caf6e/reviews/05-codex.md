## Declarative viewport documentation promises automatic measurement
- where: src/react/container/props.ts:27 (ContainerBoxProps)
- scenario: Mount a children-form Container with no viewport in a 600 by 400 resizable parent. The shared prop documentation says omitting viewport auto-measures with ResizeObserver, but this path applies CSS width and height of 100% and publishes no measured viewport to its descendants.
- evidence: read
- severity: low
- fix: src/react/container/props.ts
- size: line
- cause: store-only viewport semantics documented on shared props
- confidence: sure

## A split shade paints behind an overlay-only pane in CSS flow
- where: src/react/container/store.tsx:497 (StoreContainer)
- scenario: Use the overlay-only split example from the drop-intent tests with a flow parent and give the overlay's opaque pane position relative and zIndex 0. Hover an accepted split onto that pane. FlowSplitPreview copies depth 0, but its sibling appears before the overlay pane in the DOM, so the opaque pane covers the shade. The shade should paint over the half of the pane being split.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx
- size: line
- cause: flow fallback shade rendered before the overlay
- confidence: sure

## Overlay-only affordances can control panes the overlay omits
- where: src/react/container/store.tsx:641 (StoreContainer)
- scenario: Render a desktop layout with window controls and affordances enabled. Use the overlay-only pattern to draw and mark just one of two placed windows. The marker filter excludes the omitted window from focus and drop hit-testing, but the affordance predicate admits every child without chrome, so the omitted window still gets interactive title, close or resize controls over its unused slot.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx
- size: function
- cause: affordance admission bypasses overlay markers
- confidence: sure

## A preview can remove an overlay pane from its own base hit-test
- where: src/react/container/store.tsx:248 (StoreContainer)
- scenario: Draw overlay panes from placements and suppress an onto-pane when a live preview withholds it or the overlay hides it for the gesture. Once the accepted preview commits, the current marker set loses that pane. The next pointer sample projects from the base layout but filters out the pane using preview DOM, so it can lose the split while the pointer stays over the base slot and reacquire it after the base pane returns.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx
- size: function
- cause: base placement filtering reads live preview markers
- confidence: likely

## A same-parent declarative wrapper hides its panes from the enclosing drop target
- where: src/react/container/declarative.tsx:50 (declarativeBox)
- scenario: Put a JSX-children Container with parentId equal to its enclosing flow Zone's id inside that Zone, with acceptsDrops on the Zone. The Container shares the Zone's registry, but stamps its own container-root boundary. The Zone's drop target discards panes behind that boundary and the inner Container registers no competing target, so dropping between two visible panels resolves against an empty list instead of those panels.
- evidence: read
- severity: medium
- fix: src/react/container/declarative.tsx
- size: function
- cause: shared container registry paired with a separate drag measurement boundary
- confidence: sure

## Files read

src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx

<!-- done: 5 findings, files read: 5 -->
