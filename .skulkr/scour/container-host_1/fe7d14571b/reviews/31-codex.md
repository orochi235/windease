## Drag-driven collapse leaves ancestor size limits stale
- where: src/container-host/inputs.ts:147 (collapseKey)
- scenario: A horizontal strip contains a nested strip with a regular pane and an empty group. The regular pane has a minimum width, and the collapse policy opens the empty group from 0px to 100px for an eligible drag. The nested strip's derived minimum width grows by 100px, but the ancestor's direct item remains open and unlocked. After setDrag the ancestor reuses its old placement, even though a fresh layout would reserve more width for the nested strip.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: collapse key omits derived limits
- confidence: sure

## Content width misses font changes driven by ancestor attributes
- where: src/container-host/ancestry.ts:51 (createAncestryWatch)
- scenario: A content-sized pane wraps in a constrained box and inherits its font from a CSS rule keyed to an ancestor's data-density attribute. Changing that attribute changes the unwrapped width while the constrained box still has the same width and line count. Neither the ancestry observer nor ResizeObserver triggers, so the reported natural width stays at the previous font's width.
- evidence: read
- severity: low
- fix: src/container-host/ancestry.ts
- size: line
- cause: ancestor attribute filter misses CSS selectors
- confidence: sure

## A natural-size binding started off-document misses the ancestors it mounts under
- where: src/container-host/dom.ts:160 (observeNatural)
- scenario: A DOM binding installs max-content measurement on a new, parentless element and then inserts it. The first ResizeObserver report measures it in place, but never refreshes the ancestry watch installed while it had no ancestors. Later a parent class changes the inherited font without changing the constrained box width or line count. Natural width stays stale because the parent was never watched.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts, src/container-host/ancestry.ts
- size: function
- cause: resize reports do not refresh ancestry
- confidence: sure

## Split previews drop the natural size of a source wrapped by drop.wrap
- where: src/container-host/outcome-preview.ts:235 (previewLayout)
- scenario: Split a pane whose measured content width is 80px beside an existing pane, with the destination configured to wrap the arriving pane in a stack. The source stack inherits content sizing, but the preview only synthesizes measurements for direct children of the host and feeds the inner split the original measurement map. The strip therefore sizes the source stack as unmeasured, such as giving it an equal fill share in a 400px strip with one other flexible pane, even though an 80px measurement is available for its sole child.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: wrapper measurements are projected only at the root
- confidence: sure

## Previewing a strip eagerly probes every seam's limits
- where: src/container-host/outcome-preview.ts:479 (handleAsDrawn)
- scenario: Drag across a resizable strip with many panes, even with affordance rendering disabled. Each preview copies every surviving seam with object spread, invoking its lazy bounds getter. Every getter runs full-row resize probes, so a pointer sample does at least quadratic row work even though nobody reads the bounds.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: object spread evaluates lazy seam bounds
- confidence: sure

## Destruction during attach leaves the host subscribed
- where: src/container-host/host.ts:95 (attach)
- scenario: A parent has cached its layout and subscribes to changes. A detached nested host attaches with a filter that hides its only child, so registering the nested host synchronously recollapses the parent. If the parent subscriber destroys the nested host, destroy only sees the registrations installed so far. The interrupted wire call resumes and adds the focus, layout and store subscriptions to the destroyed host, retaining it after teardown.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts, src/container-host/wire.ts
- size: function
- cause: synchronous notification interrupts registration
- confidence: sure

## A preview seam can resize a different neighbor than the one it shows
- where: src/container-host/outcome-preview.ts:387 (previewLayout)
- scenario: A horizontal neighbor-resize strip has panes A and B. A preview inserts X between them. The displayed seam after A names A and X, but keeps the same ID as the live seam after A. Dispatch a small keyboard resize through that displayed seam, or dispatch its ID through the host while a hand-set preview is showing. Dispatch finds A and B in truth and writes B's size even though the displayed seam names X.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/container-host/strategy-calls.ts
- size: function
- cause: preview and live affordances share IDs across different targets
- confidence: sure

## A throttled descendant lock leaves the ancestor seam advertising travel it refuses
- where: src/container-host/compute.ts:32 (permitted)
- scenario: In a throttled store, an outer strip has a seam after an inner strip. Lock a drawn inner pane against resizing while publication waits. The outer layout derives the indirect lock from published items, and its truth lock check only sees the immediate group named by the seam. The seam still reports its unlocked range, while dispatch derives the descendant lock from truth and refuses the resize.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: function
- cause: indirect resize locks use different views for layout and dispatch
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 8 findings, files read: 7 -->
