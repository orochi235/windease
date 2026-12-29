## A null scrollRef can make the container measure its own overflow as viewport space
- where: src/react/container/store.tsx:254 (StoreContainer)
- scenario: Without a fixed viewport, use a state-backed scrollRef that is null while the optional scroll wrapper is absent. Put a desktop window past the right edge. The host measures the container itself via scrollRef ?? ref, but the render treats null as a supplied scroller and increases the measured box by the overflow. The next layout receives the grown width as its viewport. Passing null should give the same viewport geometry as omitting the prop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent null handling between viewport measurement and overflow sizing
- confidence: sure

## An unattached scroll ref object leaves the container without a viewport
- where: src/react/container/store.tsx:121 (StoreContainer)
- scenario: Pass a useRef<HTMLDivElement>(null) for a conditionally rendered scroll wrapper and mount the Container without that wrapper or a fixed viewport. The ref object wins over the container ref, but useDropContainerLayout sets the viewport to null because the object has no element. The placed panes have no layout until the wrapper mounts. An absent scroll element should fall back to the container itself.
- evidence: read
- severity: medium
- fix: src/react/container-layout/layout.ts
- size: function
- cause: viewport fallback tests the ref object instead of its element
- confidence: sure

## Holding Enter repeatedly activates the same click affordance
- where: src/react/affordances.tsx:677 (ClickAffordance)
- scenario: Focus a desktop window's Zoom affordance and hold Enter long enough for keyboard repeat. Each repeated keydown can synthesize a button click. The repeat branch skips recording a new binding but leaves the held one valid, so the clicks keep toggling zoom instead of dispatching once per press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key repeat is ignored for press tracking but still triggers native activation
- confidence: sure

## An undefined authored margin can erase overflow compensation from the box
- where: src/react/container/store.tsx:262 (StoreContainer)
- scenario: Give a scrolled desktop Container inline style={{ marginLeft: compact ? 12 : undefined }}. With compact off, drag a window to negative x. The extent computes a left margin because the authored value is undefined, then the style spread replaces that generated margin with undefined. useOverflowOrigin still compensates for the generated value, so the content origin can shift and the negative portion stays unreachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undefined authored properties overwrite computed extent styles
- confidence: sure

## Panes rendered in a chrome-free overlay are omitted from placed drop hit-testing
- where: src/react/container/store.tsx:191 (readRenderedBaseLayout)
- scenario: Render the panes yourself through a Container overlay using its placements and mark their wrappers with data-node. Enable splitOnDrop and drag across a visible pane edge. The DOM harvest finds the overlay pane, but readRenderedBaseLayout always supplies an empty placements map when chrome is omitted, so the placed hit-test drops the pane and cannot resolve a split on it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base placements are filtered through chrome even when the overlay owns rendering
- confidence: sure

## A held screen-space preview stays mapped to an old pointer-surface position
- where: src/react/container-layout/layout.ts:286 (useDropContainerLayout)
- scenario: During a drag with a stationary pointer, re-render the destination with a CSS translate on the same pointer surface, for example when opening a sidebar shifts the destination. If the drag preview object and layout view are unchanged, useElementBinding keeps the same binding and never reprojects the screen sample. The preview continues feeding the strategy the old layout coordinate until the next drag sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview projection is refreshed on binding identity changes but not on committed geometry changes
- confidence: sure

## An inset clip transition can leave a workspace seam active after its pane is clipped
- where: src/react/Workspace.tsx:424 (Workspace)
- scenario: Give a frame around a WorkspaceRoot a CSS transition from inset(0) to inset(0 20px 0 0) and toggle its class so the seam lies beyond the final right clip. The class mutation measures near the transition start. The transition changes neither the frame's observed dimensions nor any watched attribute afterward, so the old seam hit area can remain indefinitely after the transition ends. The seam should reflect the current inset clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip measurements miss computed-style changes during and after CSS transitions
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

<!-- done: 7 findings, files read: 14 -->
