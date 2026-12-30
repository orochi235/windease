## Fitting a container loses multi-value margins supplied through a CSS variable

- where: src/react/container-layout/logical.ts:56 (physicalEdges)
- scenario: Set an ancestor's `--gutter: 8px 16px` and pass `style={{ margin: 'var(--gutter)', marginInlineStart: 24 }}` to a fitted Container. Resolving the logical override expands the shorthand into separate physical declarations, each carrying the entire variable. On the other three sides, the two-token substitution is invalid for a longhand and the margin falls to zero. The authored top/bottom 8px and inline-end 16px should survive.
- evidence: read
- severity: medium
- size: function
- cause: shorthand expanded before variable substitution
- confidence: sure

## Negative overflow overrides a zero margin declared in a stylesheet

- where: src/react/container-layout/overflow.ts:129 (stylesheetMargins)
- scenario: A class sets `margin-left: 0` on a Container to hold its left edge flush. With a scrolling desktop inside, drag a window past the left edge. The computed zero is treated as absence of an authored margin, so Windease installs its own nonzero inline margin and compensates the scroller. An equivalent `style={{ marginLeft: 0 }}` suppresses both.
- evidence: read
- severity: medium
- size: design
- cause: declaration presence inferred from computed magnitude
- confidence: sure

## Overlay-only split hit-testing treats every placed child as drawn after finding one marker

- where: src/react/container/store.tsx:206 (readRenderedBaseLayout)
- scenario: Use an overlay-only Container with split-on-drop, mark one drawn pane with `data-node`, and leave another placed child undrawn. Drag onto the marked pane to start a layout split preview, then move over the undrawn child's reserved rect. While a preview is showing, hit-testing reads all the base placements supplied here and can offer to split onto the undrawn child. Before the preview, the same hit-test filters to painted markers.
- evidence: read
- severity: medium
- size: function
- cause: a container-wide marker check substitutes for per-pane membership
- confidence: sure

## A CSS variable in transform-origin can erase both the view and the authored transform

- where: src/react/container-layout/styles.ts:43 (viewedStyle)
- scenario: Give a Container a non-identity `view` and `style={{ transform: 'rotate(10deg)', transformOrigin: 'var(--pivot)' }}`, with `--pivot: 20% 80%` supplied by its theme. The code treats the variable token as one X length and embeds it in `calc(-1 * var(--pivot))`. After substitution it is two lengths, making the entire composed transform invalid. The rotation and the view both disappear instead of composing around the authored origin.
- evidence: read
- severity: medium
- size: design
- cause: unresolved transform origin interpolated as a single length
- confidence: sure

## Workspace resize completion ignores pending size publications for roots outside the active seam

- where: src/react/Workspace.tsx:539 (onActiveChange)
- scenario: Put two fixed side roots around one flexible center and resize either seam while workspace sizing is reducing both side widths. The dispatch saves the other side's drawn width in the same transaction. If that other root alone has a pending publication, release checks only the seam's own panes for pending writes. The workspace ends resize suppression before that sibling's final width publishes, so its nested panes can settle-animate the delayed resize.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/affordances.tsx
- size: function
- cause: final-paint tracking uses declared endpoints in place of actual writes
- confidence: sure

## Applying a view changes the pivot of a rotation styled by a class

- where: src/react/container-layout/styles.ts:42 (viewedStyle)
- scenario: Give the Container class a stylesheet rule `transform-origin: left top`, pass `style={{ transform: 'rotate(10deg)' }}`, then turn on a non-identity `view`. Before the view, the class supplies the rotation pivot. With the view, the renderer adds an inline `transformOrigin: '50% 50%'`, shifting the rotation and the pane positions even though the class and authored transform stayed the same.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx
- size: design
- cause: composed transform defaults to center without consulting the authored CSS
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

<!-- done: 6 findings, files read: 16 -->
