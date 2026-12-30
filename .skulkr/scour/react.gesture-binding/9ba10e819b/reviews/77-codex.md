## A workspace reveal can show a pane using a seam drawn against a replaced neighbor
- where: src/react/Workspace.tsx:342 (Workspace)
- scenario: In a throttled store, leave a hidden root A unchanged and replace its visible neighbor B under the same ID while the old B is still published. Rerender Workspace from the parent before B publishes. The reveal geometry still comes from the old B, but the endpoint guard now records the replacement's truth identity. RevealHandle's own binding covers only hidden A, so activating that old seam can show A against the replacement B. It should refuse until the new neighbor has published and supplied the reveal geometry.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: truth identities attached to published geometry
- confidence: likely

## A click affordance clears an unrelated pointer's pending press
- where: src/react/affordances.tsx:779 (ClickAffordance)
- scenario: A primary pointer presses a control and a second pointer on the same control is independently canceled. The cancel clears the shared flag. When the browser delivers the original pointer's click, the control discards it. The cancellation should apply to the pointer that was canceled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared press flag across pointer IDs
- confidence: sure

## Fitted containers resolve logical insets after they have left the scope needed to resolve them
- where: src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)
- scenario: Give a fitted Container a class that defines `--dock-inset: 12px` and set `style={{ position: 'absolute', insetInlineStart: 'var(--dock-inset)' }}`. The carrier test skips insetInlineStart, then physicalEdges converts it to left or right and splitFrameStyles moves it onto the enclosing frame. The class lives on the box, so the variable is undefined on the frame and the inset is lost. Logical inset values such as `2em` similarly use the frame's font when the class changes the box's font size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame property classification runs before logical inset expansion
- confidence: sure

## A ref can retarget from a hidden scroller without moving its bindings
- where: src/react/container-layout/binding.ts:104 (useElementBinding)
- scenario: Pass a ref to Container's scrollRef. In an independently rendered ancestor, remove the ref from an already display:none scroller and attach it to a newly visible scroller, while keeping Container mounted without a render. The old scroller's observed size was already zero, so ResizeObserver need not notify after removal. The mutation fallback is disabled while an element is held, leaving the viewport and scroll listeners bound to the old scroller until Container renders again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: attachment detection depends on the old element changing size
- confidence: sure

## A stale pane click can raise a different registration with the same ID
- where: src/react/affordance-hit.ts:137 (clickRaiseHandler)
- scenario: Press a pane in a desktop configured with `raise: 'click'`, then replace that pane under the same ID and parent while the old pane is still published. Releasing on the still-displayed pane raises the replacement in truth, because the wrapper's click handler checks only ID and parent. The click should apply only to the pane that supplied the pressed wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click raise checks membership without registration identity
- confidence: sure

## A store container can measure an old pane as its replacement
- where: src/react/container/store.tsx:543 (StoreContainer)
- scenario: Replace a content-sized child under the same ID in a throttled store and rerender Container before the replacement publishes. The old chrome and sizing hints still come from the published child, but MeasuredContent gets the replacement's truth lifecycle. Its effect tears down and rebinds the natural-size observer to the old DOM under the reused ID, reporting the old content as the new pane's size. The measurement binding should follow the registration that produced the measured DOM.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx, src/container-host/dom.ts
- size: design
- cause: measured chrome and observer registration taken from different store views
- confidence: likely

## A CSS comment in a margin shorthand changes fitted edge sizes
- where: src/react/container-layout/logical.ts:56 (physicalEdges)
- scenario: Use a fitted Container with `margin: '8px /* vertical */ 16px'` and `marginInlineStart: 4` in LTR. The browser accepts this two-value margin. The splitter treats the comment and its words as three extra components, assigning invalid strings to physical margin sides and losing the 16px right margin and 8px bottom margin. It should resolve the logical override while retaining the other sides of the authored shorthand.
- evidence: read
- severity: low
- fix: src/react/css-length.ts
- size: function
- cause: shorthand tokenizer does not skip CSS comments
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
