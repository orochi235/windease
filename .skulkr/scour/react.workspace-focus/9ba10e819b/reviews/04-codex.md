## An outer hold source disables text selection on grips owned by nested sources
- where: src/react/styles.css:143 (hold touch policy)
- scenario: Nest a handle-mode reorder container that allows ordinary touch scrolling and text selection inside a handle-mode reorder source with touchScroll="hold". Text in the inner marked grip cannot be selected because the outer hold rule matches across the nested source boundary. The grip belongs to the inner source and should follow its policy.
- evidence: read
- severity: low
- size: line
- cause: unscoped hold descendant selector
- confidence: sure

## A throttled store makes JSX presets hit React's update-depth limit
- where: src/react/useNodeBinding.ts:182 (useNodeBinding)
- scenario: Mount a Zone or Panel under a Provider using a Store with a throttle policy. The layout effect schedules an immediate rerender whenever the published node differs by identity from the truth record. Before publication the records can differ, and after publication the publisher uses a separate record with frozen machines, so even a no-op reconcile schedules another synchronous render. React eventually throws instead of mounting the preset.
- evidence: read
- severity: high
- size: line
- cause: comparing published identity with truth identity
- confidence: sure

## A valid numeric pin can throw before its siblings register
- where: src/react/useNodeBinding.ts:135 (useNodeBinding)
- scenario: Mount a pin-enabled Zone with two new Panels, the first declaring pinned={1}. The parent's queued child registrations run in order. The first panel tries to claim slot 1 while it is still the only registered child. setPinned throws PinIndexError and the hook surfaces it from the layout effect even though slot 1 exists in the committed two-panel tree.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: function
- cause: applying sibling-dependent props during registration
- confidence: sure

## Replacing a ref target in a child leaves the previous element bound
- where: src/react/useContainerLayout.ts:104 (useElementBinding)
- scenario: A component calls useContainerLayout with a viewport ref passed to a viewport child. The child uses its own state to replace the element receiving the ref. React updates ref.current, but the layout effect belongs to the ancestor, which did not render. The old element stays observed and resizes of the new viewport never reach the strategy until the ancestor renders for another reason.
- evidence: read
- severity: medium
- size: design
- cause: polling the ref only on the hook owner's commits
- confidence: sure

## Zooming a scrolling desktop makes its left and top overflow unreachable
- where: src/react/useContainerLayout.ts:409 (scrollExtentStyle)
- scenario: Use a desktop with overflow scrolling, an external scrollRef, and view scale 2. Put a 100px-wide panel at x=-100. The reported left overflow is 100 layout pixels. The helper grants a 100px outer margin, but the transform puts the panel 200px to the left of the box origin. At scrollLeft=0, 100px of the panel is still past the reachable left edge.
- evidence: read
- severity: medium
- size: function
- cause: applying layout-pixel overflow as an unscaled outer margin
- confidence: sure

## A child layout effect can release a gesture through its previous callbacks
- where: src/react/useGesture.ts:20 (useGesture)
- scenario: A parent passes the gesture to a child and updates commit to act on a newly selected document. In that update the child releases an armed gesture from a layout effect. Child layout effects run before the parent's layout effect refreshes latest.current, so release invokes the previous document's callback.
- evidence: read
- severity: medium
- size: line
- cause: publishing gesture callbacks after descendant layout effects
- confidence: sure

## A discarded strategy-provider render can reset a live container's view
- where: src/react/strategies.tsx:39 (StrategyRegistryProvider)
- scenario: A consumer of useContainerLayout sets its view to scale 2 through the returned setView. Start a transition that changes a registry entry and suspends below the provider. The provider has already overwritten its shared ref. A later urgent render with the original strategies then creates a new Map for the same committed entries. useContainerLayout replaces its host and the imperative view returns to identity even though the strategy change never committed.
- evidence: read
- severity: medium
- size: function
- cause: writing the committed registry cache during speculative render
- confidence: sure

## A text field inside a reorder grip can block touch scrolling without starting a drag
- where: src/react/styles.css:138 (handle touch policy)
- scenario: In a scrollable reorder container, mark a title bar as the handle and put a rename input inside it. Swiping on the input cannot scroll the container because the marked ancestor has touch-action: none. isReorderGrip exempts the input, so the same press starts no reorder either. The field is documented as exempt from reorder presses.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: design
- cause: touch-action applies across descendants that the gesture excludes
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
